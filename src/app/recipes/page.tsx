import { RecipesClient } from "./recipes-client";

export const dynamic = "force-dynamic";

export default function RecipesPage() {
  return (
    <div className="space-y-5">
      <div>
        <h1 className="page-title">Recipes</h1>
        <p className="page-sub">Save recipes, see what you can cook now, and send missing ingredients to your grocery list.</p>
      </div>
      <RecipesClient />
    </div>
  );
}
