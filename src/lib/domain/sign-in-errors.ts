// Wrong credentials get one message that does not say which field failed. Anything else gets a generic one.
export function translateSignInError(code: string | null | undefined): string {
  return code === "invalid_credentials"
    ? "Correo o contraseña incorrectos"
    : "No se pudo iniciar sesión. Inténtalo de nuevo";
}
