require("dotenv").config({ override: true });

const bcrypt = require("bcrypt");
const prisma = require("../src/config/prisma");

async function main() {
  const email = process.env.SEED_ADMIN_EMAIL || "demo@flyrank.local";
  const password = process.env.SEED_ADMIN_PASSWORD || "FlyRankDemo123!";

  const passwordHash = await bcrypt.hash(password, 10);

  const user = await prisma.user.upsert({
    where: { email },
    update: { passwordHash },
    create: { email, passwordHash },
  });

  const existingWidget = await prisma.widget.findFirst({
    where: { userId: user.id },
  });

  const widget = existingWidget || await prisma.widget.create({
    data: {
      userId: user.id,
      type: "contact",
      title: "FlyRank Demo Widget",
      description: "Seeded demo lead-capture widget",
      buttonText: "Send",
      fields: [
        { name: "name", label: "Name", type: "text", required: true },
        { name: "email", label: "Email", type: "email", required: true },
        { name: "message", label: "Message", type: "textarea", required: false },
      ],
      displayOptions: { theme: "light" },
      status: "ACTIVE",
    },
  });

  console.log("Seed complete.");
  console.log(`Admin email: ${email}`);
  console.log(`Admin password: ${password}`);
  console.log(`Widget publicId: ${widget.publicId}`);
}

main()
  .catch((error) => {
    console.error("Seed failed:", error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
