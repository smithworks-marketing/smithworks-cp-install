import { accountResetAction } from "@/app/account/actions";

export async function POST() {
  await accountResetAction();
}
