import Link from "next/link";
import { auth, signOut } from "@/auth";

export async function NavBar() {
  const session = await auth();

  return (
    <nav className="flex items-center justify-between border-b px-6 py-3">
      <div className="flex items-center gap-4 text-sm">
        <Link href="/dashboard" className="font-semibold">
          work buddy
        </Link>
        {session && (
          <>
            <Link href="/dashboard">今日</Link>
            <Link href="/vocab">背单词</Link>
            <Link href="/vocab/upload">导入单词</Link>
            <Link href="/plan">AI 排程</Link>
            {session.user.isAdmin && <Link href="/admin/users">账号管理</Link>}
          </>
        )}
      </div>
      <div className="text-sm">
        {session ? (
          <form
            action={async () => {
              "use server";
              await signOut({ redirectTo: "/login" });
            }}
          >
            <button type="submit" className="underline">
              {session.user?.email} · 退出
            </button>
          </form>
        ) : (
          <Link href="/login" className="underline">
            登录
          </Link>
        )}
      </div>
    </nav>
  );
}
