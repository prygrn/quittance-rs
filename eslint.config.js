import eslint from "@eslint/js";
import tseslint from "typescript-eslint";

export default tseslint.config(
  {
    ignores: [
      "target/",
      "dist/",
      "node_modules/",
      ".agents/",
      "src-tauri/target/",
      "design/mockup/",
    ],
  },
  eslint.configs.recommended,
  tseslint.configs.strict,
  {
    // Conventions de nommage du kernel (rules/always/conventions.md) appliquées au TypeScript.
    rules: {
      "@typescript-eslint/naming-convention": [
        "error",
        { selector: "default", format: ["camelCase"] },
        {
          selector: "variable",
          modifiers: ["const", "global"],
          format: ["camelCase", "UPPER_CASE"],
        },
        { selector: "typeLike", format: ["PascalCase"] },
        { selector: "enumMember", format: ["PascalCase"] },
        { selector: "objectLiteralProperty", format: null },
        // Clé imposée par un protocole externe, comme la capacité WebDriver `tauri:options`.
        { selector: "typeProperty", modifiers: ["requiresQuotes"], format: null },
        { selector: "import", format: null },
      ],
    },
  },
  // Sens des dépendances du frontend : app importe features et shared, une zone importe
  // seulement shared, shared n'importe ni app ni features. La règle compare le chemin
  // d'import tel qu'écrit, sans le résoudre.
  {
    files: ["src/shared/**/*.ts"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              regex: "^(\\.\\./)+(app|features)(/|$)",
              message: "src/shared/ imports nothing from src/app/ or src/features/.",
            },
          ],
        },
      ],
    },
  },
  {
    files: ["src/features/**/*.ts"],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              regex: "^(\\.\\./)+(app|features)(/|$)",
              message: "A zone under src/features/ imports nothing from src/app/ or another zone.",
            },
            // Une zone est un dossier plat : remonter d'un seul niveau mène à une autre zone.
            {
              regex: "^\\.\\./(?!\\.\\./)",
              message: "A zone under src/features/ imports nothing from another zone.",
            },
          ],
        },
      ],
    },
  },
);
