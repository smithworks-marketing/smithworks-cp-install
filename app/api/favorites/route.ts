import { favoriteAction } from "@/app/search/actions";

export async function POST(request: Request) {
  await favoriteAction(await request.formData());
}
