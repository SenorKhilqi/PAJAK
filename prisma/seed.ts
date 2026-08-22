/**
 * Prisma seed script — data awal CKPro
 *
 * Jalankan: npm run db:seed
 *
 * Yang di-seed:
 * 1. CompanyProfile (data perusahaan)
 * 2. 3 varian produk awal (SKT PRIMAVERA-12, TIS PADUD-60, TIS PADUD-75)
 * 3. Akun supervisor default
 */
import { ProductType, ContentUnit } from "@prisma/client";
import { auth } from "../lib/auth";
import { db } from "../lib/db";

async function main() {
  console.log("🌱 Seeding database CKPro...");

  // ─── 1. Company Profile ─────────────────────────────────────────────────────
  await db.companyProfile.upsert({
    where: { id: "company-profile-singleton" },
    update: {},
    create: {
      id: "company-profile-singleton",
      name: "CV. PADUD TOBACCO INDUSTRY",
      nppbkc: "000000-XXXXXXX", // Ganti dengan NPPBKC asli
      npwp: "00.000.000.0-000.000",  // Ganti dengan NPWP asli
      address: "Jl. [Alamat Perusahaan], [Kota]",
      city: "[Kota]",
      phone: "[Nomor Telepon]",
      updatedBy: "system",
    },
  });

  console.log("✅ Company profile created");

  // ─── 2. Product Variants ────────────────────────────────────────────────────
  const variants = [
    {
      code: "SKT-PRI-12",
      productType: ProductType.SKT,
      brand: "PRIMAVERA",
      contentPerPack: 12,
      contentUnit: ContentUnit.BATANG,
      hje: 10325,
      exciseTariff: 0, // Isi dengan tarif cukai aktual (Rp per batang)
      sortOrder: 1,
    },
    {
      code: "TIS-PAD-60",
      productType: ProductType.TIS,
      brand: "PADUD 06 Special",
      contentPerPack: 60,
      contentUnit: ContentUnit.GRAM,
      hje: 8000,
      exciseTariff: 0, // Isi dengan tarif cukai aktual (Rp per gram)
      sortOrder: 2,
    },
    {
      code: "TIS-PAD-75",
      productType: ProductType.TIS,
      brand: "PADUD 06 Special",
      contentPerPack: 75,
      contentUnit: ContentUnit.GRAM,
      hje: 8000,
      exciseTariff: 0, // Isi dengan tarif cukai aktual (Rp per gram)
      sortOrder: 3,
    },
  ];

  for (const variant of variants) {
    await db.productVariant.upsert({
      where: { code: variant.code },
      update: variant,
      create: variant,
    });
    console.log(`✅ Variant created: ${variant.code} — ${variant.brand} (${variant.contentPerPack} ${variant.contentUnit.toLowerCase()})`);
  }

  // ─── 3. Default Supervisor Account ──────────────────────────────────────────
  // Cek apakah supervisor sudah ada
  const adminEmail = "adminpadud@ckpro.local";
  const adminPassword = "banjar123";
  const existingAdmin = await db.user.findFirst({
    where: { email: adminEmail },
  });

  if (!existingAdmin) {
    try {
      const result = await auth.api.signUpEmail({
        body: {
          email: adminEmail,
          password: adminPassword,
          name: "Admin Padud",
        },
      });
      if (result) {
        await db.user.update({
          where: { email: adminEmail },
          data: { role: "SUPERVISOR" },
        });
      }
      console.log("✅ Admin padud account created");
    } catch (error) {
      console.error("❌ Seeding error:", error);
    }
  } else {
    console.log("ℹ️  Admin padud account sudah ada, skip.");
  }

  console.log("\n🎉 Seeding selesai!");
  console.log("\nInfo login:");
  console.log("  Email   : adminpadud@ckpro.local");
  console.log("  Password: banjar123");
  console.log("  Role    : SUPERVISOR");
  console.log("\n⚠️  Jangan lupa:");
  console.log("  1. Update data perusahaan (NPPBKC, NPWP, Alamat) di /settings");
  console.log("  2. Update tarif cukai di /master/variants");
  console.log("  3. Ganti password default lewat UI");
}

main()
  .catch((e) => {
    console.error("❌ Seeding error:", e);
    process.exit(1);
  })
  .finally(async () => {
    await db.$disconnect();
  });
