// Aparência: claro, escuro ou automático (segue o celular). Fica no cookie para a página já vir certa do servidor.
export const THEME_COOKIE = "cd_theme";
export const THEMES = { light: "Claro", dark: "Escuro", system: "Automático" } as const;
export type Theme = keyof typeof THEMES;
export const isTheme = (v: string | undefined): v is Theme => !!v && Object.hasOwn(THEMES, v);
