import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { CreateUserForm } from "./create-user-form";

export default async function AdminUsersPage() {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  if (!session.user.isAdmin) redirect("/dashboard");

  const users = await prisma.user.findMany({
    select: { id: true, email: true, name: true, isAdmin: true, createdAt: true },
    orderBy: { createdAt: "desc" },
  });

  return (
    <div className="mx-auto flex max-w-xl flex-col gap-6 px-6 py-10">
      <h1 className="text-2xl font-semibold">账号管理</h1>

      <CreateUserForm />

      <div className="flex flex-col gap-2">
        <p className="font-medium">现有账号</p>
        <ul className="flex flex-col gap-2">
          {users.map((u) => (
            <li key={u.id} className="flex items-center justify-between rounded border p-3 text-sm">
              <div>
                <p>{u.email}{u.name ? `（${u.name}）` : ""}</p>
                <p className="text-gray-500">
                  {u.isAdmin ? "管理员" : "普通用户"} · {new Date(u.createdAt).toLocaleDateString("zh-CN")}
                </p>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
