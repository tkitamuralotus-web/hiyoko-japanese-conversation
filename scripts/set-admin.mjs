import { applicationDefault, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";

const email = process.argv[2]?.trim().toLowerCase();

if (!email) {
  console.error(
    "管理者にするメールアドレスを指定してください。"
  );
  process.exit(1);
}

initializeApp({
  credential: applicationDefault(),
});

try {
  const auth = getAuth();
  const user = await auth.getUserByEmail(email);

  await auth.setCustomUserClaims(user.uid, {
    ...(user.customClaims ?? {}),
    admin: true,
  });

  console.log(`管理者権限を設定しました: ${email}`);
} catch (error) {
  console.error("管理者権限の設定に失敗しました。");
  console.error(error);
  process.exit(1);
}