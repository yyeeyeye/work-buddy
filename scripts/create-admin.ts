import bcrypt from "bcryptjs";
import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  const email = process.env.ADMIN_EMAIL;
  const password = process.env.ADMIN_PASSWORD;
  const name = process.env.ADMIN_NAME;

  if (!email || !password) {
    console.error("请设置 ADMIN_EMAIL 和 ADMIN_PASSWORD 环境变量后再运行，例如：");
    console.error("  ADMIN_EMAIL=me@example.com ADMIN_PASSWORD=xxxxxxxx npm run create-admin");
    process.exit(1);
  }
  if (password.length < 8) {
    console.error("密码至少 8 位");
    process.exit(1);
  }

  const passwordHash = await bcrypt.hash(password, 10);

  const user = await prisma.user.upsert({
    where: { email },
    update: { passwordHash, isAdmin: true, name },
    create: { email, passwordHash, isAdmin: true, name },
  });

  console.log(`管理员账号已就绪：${user.email}`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
