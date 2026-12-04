<?php

namespace App\Support;

/** Pure decimal-string arithmetic. Never cast currency aggregates to float. */
final class IdrAmount
{
    public const MAX_BIGINT = '9223372036854775807';

    public static function normalize(string|int $value): string
    {
        $result = ltrim((string) $value, '0');
        return $result === '' ? '0' : $result;
    }

    public static function fitsBigint(string|int $value): bool
    {
        $amount = (string) $value;
        return preg_match('/^(0|[1-9][0-9]*)$/D', $amount) === 1
            && self::compare($amount, self::MAX_BIGINT) <= 0;
    }

    public static function compare(string|int $left, string|int $right): int
    {
        $a = self::normalize($left);
        $b = self::normalize($right);
        return (strlen($a) <=> strlen($b)) ?: strcmp($a, $b);
    }

    public static function add(string|int $left, string|int $right): string
    {
        $a = self::normalize($left);
        $b = self::normalize($right);
        $i = strlen($a) - 1;
        $j = strlen($b) - 1;
        $carry = 0;
        $result = '';
        while ($i >= 0 || $j >= 0 || $carry) {
            $sum = ($i >= 0 ? (int) $a[$i--] : 0) + ($j >= 0 ? (int) $b[$j--] : 0) + $carry;
            $result = ($sum % 10).$result;
            $carry = intdiv($sum, 10);
        }
        return self::normalize($result);
    }

    /** Signed result of two nonnegative integer strings. */
    public static function subtract(string|int $left, string|int $right): string
    {
        if (self::compare($left, $right) < 0) {
            return '-'.self::subtract($right, $left);
        }
        $a = self::normalize($left);
        $b = self::normalize($right);
        $i = strlen($a) - 1;
        $j = strlen($b) - 1;
        $borrow = 0;
        $result = '';
        while ($i >= 0) {
            $digit = (int) $a[$i--] - $borrow - ($j >= 0 ? (int) $b[$j--] : 0);
            $borrow = 0;
            if ($digit < 0) {
                $digit += 10;
                $borrow = 1;
            }
            $result = $digit.$result;
        }
        return self::normalize($result);
    }

    /**
     * Exact quotient and remainder of (amount * weight) / divisor.
     * Inputs are canonical nonnegative BIGINT strings, divisor > 0. The
     * intermediate product may have 38 digits; no machine-width product or float.
     * The quotient itself is not clamped (the allocator uses weight <= divisor).
     *
     * @return array{0: string, 1: string}
     */
    public static function productDivmod(string $amount, string $weight, string $divisor): array
    {
        if (!self::fitsBigint($amount) || !self::fitsBigint($weight)
            || !self::fitsBigint($divisor) || $divisor === '0') {
            throw new \InvalidArgumentException('Operand proporsional Rupiah tidak valid.');
        }

        // Decimal multiplication: each iteration appends one digit to the
        // multiplier, then adds the multiplicand at most nine times.
        $product = '0';
        foreach (str_split($weight) as $digit) {
            $product = self::normalize($product.'0');
            for ($i = 0; $i < (int) $digit; $i++) {
                $product = self::add($product, $amount);
            }
        }

        // Decimal long division. Prior remainder < divisor guarantees at most
        // nine subtractions per digit, regardless of the amount in Rupiah.
        $quotient = '';
        $remainder = '0';
        foreach (str_split($product) as $digit) {
            $remainder = self::normalize($remainder.$digit);
            $q = 0;
            while (self::compare($remainder, $divisor) >= 0) {
                $remainder = self::subtract($remainder, $divisor);
                $q++;
            }
            $quotient .= (string) $q;
        }

        return [self::normalize($quotient), $remainder];
    }

}
