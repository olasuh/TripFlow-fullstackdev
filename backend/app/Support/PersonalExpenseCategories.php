<?php

namespace App\Support;

final class PersonalExpenseCategories
{
    public const LABELS = [
        'food_drink' => 'Makanan & Minuman',
        'transport' => 'Transportasi',
        'accommodation' => 'Akomodasi',
        'tickets_activities' => 'Tiket & Aktivitas',
        'shopping' => 'Belanja',
        'other' => 'Lainnya',
    ];

    public static function keys(): array
    {
        return array_keys(self::LABELS);
    }

    public static function list(): array
    {
        $result = [];
        foreach (self::LABELS as $value => $label) {
            $result[] = compact('value', 'label');
        }
        return $result;
    }
}
