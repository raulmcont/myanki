import { serverClient } from "@/server/client";
import NewDeckPage from "./NewDeckPage";

export default async function NewDeck() {
  const { languages } = await serverClient.languages.list({});
  return <NewDeckPage languages={languages} />;
}
