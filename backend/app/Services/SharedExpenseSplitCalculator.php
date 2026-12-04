<?php

namespace App\Services;

use App\Support\IdrAmount;
use InvalidArgumentException;

/**
 * Step 16 / UC-12: pure split calculator. No database access, writes, or HTTP.
 *
 * IMPORTANT: $tripMemberUserIds MUST be taken from trip_members by trusted
 * backend code (never from a client request). The future UC-11 integration
 * must also enforce trip type/status/permissions and persist atomically.
 *
 * Inputs and money outputs use decimal IDR strings (signed BIGINT range).
 * Item quantities use checked integer math on 64-bit PHP; proportional
 * charge calculations use exact decimal-string intermediates.
 */
final class SharedExpenseSplitCalculator
{
    private const MAX_QUANTITY = '4294967295'; // existing unsigned INT column

    /**
     * @param array<int, mixed> $tripMemberUserIds trusted membership snapshot
     * @param array<string, mixed> $input validated below, not yet persisted
     * @return array<string, mixed> allocations, item shares, and bill candidates
     */
    public function calculate(array $tripMemberUserIds, array $input): array
    {
        if (PHP_INT_SIZE !== 8) {
            throw new InvalidArgumentException('UC-12 memerlukan runtime PHP 64-bit.');
        }

        $this->allowKeys($input, [
            'method', 'total_amount_idr', 'created_by_user_id',
            'paid_by_user_id', 'participant_user_ids', 'items',
            'custom_allocations', 'additional_charges',
        ], 'expense');

        $members = $this->userIds($tripMemberUserIds, 'tripMemberUserIds');
        if (count($members) < 2) {
            throw new InvalidArgumentException('Perjalanan kelompok harus memiliki minimal dua anggota.');
        }

        $method = $input['method'] ?? null;
        if (!in_array($method, ['equal', 'item', 'custom'], true)) {
            throw new InvalidArgumentException('method harus equal, item, atau custom.');
        }

        $total = $this->money($input['total_amount_idr'] ?? null, 'total_amount_idr', false);
        $creator = $this->userId($input['created_by_user_id'] ?? null, 'created_by_user_id');
        $payer = $this->userId($input['paid_by_user_id'] ?? null, 'paid_by_user_id');
        $this->mustBeMember([$creator, $payer], $members, 'Pembuat/pembayar');

        $participants = $this->userIds($input['participant_user_ids'] ?? null, 'participant_user_ids');
        $this->mustBeMember($participants, $members, 'Peserta');

        $shares = array_fill_keys($participants, '0');
        $itemResults = [];
        $subtotal = null;
        $chargeResults = [];

        if ($method === 'equal') {
            $this->forbidKeys($input, ['items', 'custom_allocations', 'additional_charges'], 'equal');
            $shares = $this->distribute($total, $participants);
        } elseif ($method === 'item') {
            $this->forbidKeys($input, ['custom_allocations'], 'item');
            [$shares, $itemResults, $subtotal] = $this->itemized(
                $input['items'] ?? null,
                $participants,
                $members
            );
            // Explicit null is invalid; absent and [] preserve legacy semantics.
            $charges = array_key_exists('additional_charges', $input) ? $input['additional_charges'] : [];
            if ($charges === [] && $subtotal !== $total) {
                throw new InvalidArgumentException('Jumlah subtotal item tidak sama dengan total pengeluaran.');
            }
            [$shares, $chargeResults] = (new ExpenseChargeCalculator())->calculate($shares, $subtotal, $charges, $total);
        } else {
            $this->forbidKeys($input, ['items', 'additional_charges'], 'custom');
            $shares = $this->custom($input['custom_allocations'] ?? null, $participants);
        }

        $allocations = [];
        $sumAllocated = '0';
        $bills = [];
        $sumDebt = '0';
        foreach ($participants as $id) {
            $share = $shares[$id];
            $sumAllocated = $this->addChecked($sumAllocated, $share, 'total alokasi');
            $allocations[] = ['user_id' => $id, 'share_amount_idr' => $share];

            // The payer's own share is recorded, but NOT a debt to self.
            if ($id !== $payer && $share !== '0') {
                $bills[] = [
                    'debtor_user_id' => $id,
                    'creditor_user_id' => $payer,
                    'amount_idr' => $share,
                ];
                $sumDebt = $this->addChecked($sumDebt, $share, 'total tagihan');
            }
        }
        if (IdrAmount::compare($sumAllocated, $total) !== 0) {
            throw new InvalidArgumentException('Jumlah seluruh alokasi harus tepat sama dengan total pengeluaran.');
        }

        $payerShare = $shares[$payer] ?? '0';
        if (IdrAmount::compare($this->addChecked($sumDebt, $payerShare, 'rekonsiliasi'), $total) !== 0) {
            throw new InvalidArgumentException('Total kewajiban tidak konsisten dengan bagian pembayar.');
        }

        return [
            'method' => $method,
            'created_by_user_id' => $creator, // recorder; not necessarily payer
            'paid_by_user_id' => $payer,       // creditor / receiver of payments
            'participant_user_ids' => $participants, // consumers, including payer if selected
            'total_amount_idr' => $total,
            'total_allocated_idr' => $sumAllocated,
            'payer_share_amount_idr' => $payerShare,
            'total_bills_idr' => $sumDebt,
            'allocations' => $allocations, // future bill_allocations rows
            'bills' => $bills,             // *candidates*, not persisted bills
            'items' => $itemResults,       // expense_items + expense_item_shares
            'items_subtotal_idr' => $subtotal,
            'additional_charges' => $chargeResults,
        ];
    }

    /** @return array{0: array<int, string>, 1: list<array<string, mixed>>, 2: string} */
    private function itemized(mixed $items, array $participants, array $members): array
    {
        if (!is_array($items) || !array_is_list($items) || $items === []) {
            throw new InvalidArgumentException('items harus berupa daftar item yang tidak kosong.');
        }

        $shares = array_fill_keys($participants, '0');
        $usedParticipants = [];
        $sumItems = '0';
        $results = [];
        foreach ($items as $index => $item) {
            $label = 'items['.$index.']';
            if (!is_array($item) || array_is_list($item)) {
                throw new InvalidArgumentException($label.' harus berupa objek.');
            }
            $this->allowKeys($item, ['name', 'unit_price_idr', 'quantity', 'participant_user_ids'], $label);
            $name = $item['name'] ?? null;
            if (!is_string($name) || trim($name) === '' || mb_strlen($name) > 160) {
                throw new InvalidArgumentException($label.'.name wajib diisi, maksimal 160 karakter.');
            }
            $name = trim($name);
            $unit = $this->money($item['unit_price_idr'] ?? null, $label.'.unit_price_idr', true);
            $quantity = $this->quantity($item['quantity'] ?? null, $label.'.quantity');
            $itemParticipants = $this->userIds($item['participant_user_ids'] ?? null, $label.'.participant_user_ids');
            $this->mustBeMember($itemParticipants, $members, $label.'.peserta');
            $this->mustBeMember($itemParticipants, $participants, $label.'.peserta harus dipilih pada pengeluaran');
            foreach ($itemParticipants as $id) {
                $usedParticipants[$id] = true;
            }

            $unitNumber = (int) $unit;
            if ($unitNumber !== 0 && $quantity > intdiv(PHP_INT_MAX, $unitNumber)) {
                throw new InvalidArgumentException($label.' melebihi BIGINT Rupiah.');
            }
            $itemTotal = (string) ($unitNumber * $quantity);
            $sumItems = $this->addChecked($sumItems, $itemTotal, 'total item');
            $itemShares = $this->distribute($itemTotal, $itemParticipants);
            $rows = [];
            foreach ($itemShares as $id => $amount) {
                $shares[$id] = $this->addChecked($shares[$id], $amount, 'bagian anggota');
                $rows[] = ['user_id' => $id, 'amount_idr' => $amount];
            }
            $results[] = [
                'name' => $name,
                'unit_price_idr' => $unit,
                'quantity' => $quantity,
                'total_amount_idr' => $itemTotal,
                'shares' => $rows,
            ];
        }

        $idsFromItems = array_keys($usedParticipants);
        sort($idsFromItems, SORT_REGULAR);
        if ($idsFromItems !== $participants) {
            throw new InvalidArgumentException('Daftar peserta pengeluaran harus sama dengan gabungan peserta item.');
        }
        return [$shares, $results, $sumItems];
    }

    /** @return array<int, string> */
    private function custom(mixed $rows, array $participants): array
    {
        if (!is_array($rows) || !array_is_list($rows) || $rows === []) {
            throw new InvalidArgumentException('custom_allocations harus berupa daftar alokasi.');
        }
        $shares = [];
        foreach ($rows as $index => $row) {
            $label = 'custom_allocations['.$index.']';
            if (!is_array($row) || array_is_list($row)) {
                throw new InvalidArgumentException($label.' harus berupa objek.');
            }
            $this->allowKeys($row, ['user_id', 'share_amount_idr'], $label);
            $id = $this->userId($row['user_id'] ?? null, $label.'.user_id');
            if (array_key_exists($id, $shares)) {
                throw new InvalidArgumentException('Anggota tidak boleh memiliki alokasi custom ganda.');
            }
            $shares[$id] = $this->money($row['share_amount_idr'] ?? null, $label.'.share_amount_idr', true);
        }
        $ids = array_keys($shares);
        sort($ids, SORT_REGULAR);
        if ($ids !== $participants) {
            throw new InvalidArgumentException('Setiap peserta harus memiliki tepat satu alokasi custom.');
        }
        ksort($shares, SORT_REGULAR);
        return $shares;
    }

    /** @param list<int> $participants @return array<int, string> */
    private function distribute(string $total, array $participants): array
    {
        $number = (int) $total;
        $count = count($participants);
        $each = intdiv($number, $count);
        $remainder = $number % $count;
        $result = [];
        // Participants were sorted ascending; smallest user IDs get first remainders.
        foreach ($participants as $index => $id) {
            $result[$id] = (string) ($each + ($index < $remainder ? 1 : 0));
        }
        return $result;
    }

    /** @return list<int> */
    private function userIds(mixed $values, string $field): array
    {
        if (!is_array($values) || !array_is_list($values) || $values === []) {
            throw new InvalidArgumentException($field.' harus berupa daftar ID anggota tidak kosong.');
        }
        $unique = [];
        foreach ($values as $index => $value) {
            $id = $this->userId($value, $field.'['.$index.']');
            if (isset($unique[$id])) {
                throw new InvalidArgumentException($field.' memuat ID anggota duplikat.');
            }
            $unique[$id] = true;
        }
        $ids = array_keys($unique);
        sort($ids, SORT_REGULAR);
        return $ids;
    }

    private function userId(mixed $value, string $field): int
    {
        $id = $this->money($value, $field, false);
        return (int) $id;
    }

    private function quantity(mixed $value, string $field): int
    {
        $quantity = $this->money($value, $field, false);
        if (IdrAmount::compare($quantity, self::MAX_QUANTITY) > 0) {
            throw new InvalidArgumentException($field.' melebihi batas unsigned INT.');
        }
        return (int) $quantity;
    }

    /** Validate canonical, nonnegative IDR decimal integer in DB BIGINT range. */
    private function money(mixed $value, string $field, bool $allowZero): string
    {
        if ((!is_int($value) && !is_string($value)) || !IdrAmount::fitsBigint($value)) {
            throw new InvalidArgumentException($field.' harus integer Rupiah valid (maksimum BIGINT).');
        }
        $amount = (string) $value;
        if (!$allowZero && $amount === '0') {
            throw new InvalidArgumentException($field.' harus lebih besar dari nol.');
        }
        return $amount;
    }

    /** @param list<int> $chosen @param list<int> $allowed */
    private function mustBeMember(array $chosen, array $allowed, string $field): void
    {
        foreach ($chosen as $id) {
            if (!in_array($id, $allowed, true)) {
                throw new InvalidArgumentException($field.' memuat pengguna yang bukan anggota perjalanan/peserta sah.');
            }
        }
    }

    private function addChecked(string $left, string $right, string $field): string
    {
        $sum = IdrAmount::add($left, $right);
        if (!IdrAmount::fitsBigint($sum)) {
            throw new InvalidArgumentException($field.' melebihi BIGINT Rupiah.');
        }
        return $sum;
    }

    /** @param array<string, mixed> $value @param list<string> $keys */
    private function allowKeys(array $value, array $keys, string $field): void
    {
        foreach (array_keys($value) as $key) {
            if (!in_array($key, $keys, true)) {
                throw new InvalidArgumentException($field.' memuat field yang tidak didukung: '.$key);
            }
        }
    }

    /** @param array<string, mixed> $input @param list<string> $keys */
    private function forbidKeys(array $input, array $keys, string $method): void
    {
        foreach ($keys as $key) {
            if (array_key_exists($key, $input)) {
                throw new InvalidArgumentException('Metode '.$method.' tidak menerima '.$key.'.');
            }
        }
    }
}
