<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration {
    public function up(): void
    {
        if (DB::getDriverName() !== 'mysql') {
            throw new RuntimeException('Migration kode undangan TripFlow memerlukan MySQL 8.0.16 atau lebih baru.');
        }

        // Jangan pernah memangkas atau mengganti kode undangan yang sudah dibagikan.
        // Hentikan migrasi sebelum ALTER jika masih ada data yang tidak memenuhi TF-001-A.
        $invalid = DB::selectOne(<<<'SQL'
            SELECT COUNT(*) AS total
            FROM `trips`
            WHERE (`trip_type` = 'group' AND (
                `invitation_code` IS NULL
                OR CHAR_LENGTH(`invitation_code`) <> 8
                OR OCTET_LENGTH(`invitation_code`) <> 8
                OR NOT REGEXP_LIKE(`invitation_code`, '^[A-Z0-9]{8}$', 'c')
            ))
            OR (`trip_type` = 'personal' AND `invitation_code` IS NOT NULL)
            SQL);

        if ((int) $invalid->total > 0) {
            throw new RuntimeException(
                "Ada {$invalid->total} trip dengan kode undangan tidak sesuai (wajib 8 karakter A-Z/0-9). "
                . 'Periksa dan selesaikan data tersebut secara aman sebelum migration; kode tidak diubah otomatis.'
            );
        }

        // Satu ALTER TABLE menjaga perubahan kolom + CHECK dalam satu operasi DDL.
        // CHECK lama ck_trips_code tetap berlaku; indeks UNIQUE tidak dihapus.
        DB::statement(<<<'SQL'
            ALTER TABLE `trips`
                MODIFY COLUMN `invitation_code` VARCHAR(8) NULL,
                ADD CONSTRAINT `ck_trips_invitation_code_format`
                CHECK (
                    (`trip_type` = 'personal' AND `invitation_code` IS NULL)
                    OR
                    (`trip_type` = 'group'
                        AND `invitation_code` IS NOT NULL
                        AND CHAR_LENGTH(`invitation_code`) = 8
                        AND OCTET_LENGTH(`invitation_code`) = 8
                        AND REGEXP_LIKE(`invitation_code`, '^[A-Z0-9]{8}$', 'c'))
                )
            SQL);
    }

    public function down(): void
    {
        if (DB::getDriverName() !== 'mysql') {
            throw new RuntimeException('Rollback migration kode undangan TripFlow memerlukan MySQL.');
        }

        // Rollback skema saja; tidak mengubah, mengganti, atau menghapus kode trip.
        DB::statement(<<<'SQL'
            ALTER TABLE `trips`
                DROP CHECK `ck_trips_invitation_code_format`,
                MODIFY COLUMN `invitation_code` VARCHAR(32) NULL
            SQL);
    }
};
