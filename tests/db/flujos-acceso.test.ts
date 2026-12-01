import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import { resolveLoginAccess, resolvePanelAccess } from "../../src/lib/data/access";
import { signInWithForm, signOutSession } from "../../src/lib/data/auth";
import { createShopFromForm, getSession, getShop } from "../../src/lib/data/session";
import { createAnonClient, setUpTwoShops, signUpUser } from "./support/fixtures";

// Registers a confirmed user with a known password (local Supabase has confirmation off).
async function registerWithPassword(password: string): Promise<{ email: string; userId: string }> {
  const email = `t05-${randomUUID()}@example.test`;
  const { data, error } = await createAnonClient().auth.signUp({ email, password });
  if (error || !data.user) {
    throw new Error(`no se pudo preparar el usuario: ${error?.message ?? "sin usuario"}`);
  }
  return { email, userId: data.user.id };
}

const PASSWORD = "clave-de-prueba-1";

// H1 and H4: the login flow validates on the server before Auth, and returns typed outcomes.
describe("sign-in flow (SEG-03, T-05 criterion 2)", () => {
  it("signs in with correct credentials and then the client has that session", async () => {
    const user = await registerWithPassword(PASSWORD);
    const client = createAnonClient();

    expect(await signInWithForm(client, { email: user.email, password: PASSWORD })).toEqual({
      ok: true,
      value: null,
    });
    expect(await getSession(client)).toEqual({ userId: user.userId });
  });

  it("refuses wrong credentials with the single message and leaves no session", async () => {
    const user = await registerWithPassword(PASSWORD);
    const client = createAnonClient();

    expect(await signInWithForm(client, { email: user.email, password: "otra-clave-9" })).toEqual({
      ok: false,
      fieldErrors: {},
      message: "Correo o contraseña incorrectos",
    });
    expect(await getSession(client)).toBeNull();
  });

  it("refuses empty fields with one field error each, without a message from Auth", async () => {
    expect(await signInWithForm(createAnonClient(), { email: "   ", password: "" })).toEqual({
      ok: false,
      fieldErrors: { email: "Escribe tu correo electrónico", password: "Escribe tu contraseña" },
    });
  });

  it("refuses a malformed address and an over-long password before calling Auth", async () => {
    const client = createAnonClient();

    const malformed = await signInWithForm(client, { email: "sin-arroba.example.test", password: "x" });
    const tooLong = await signInWithForm(client, { email: "ana@example.test", password: "p".repeat(73) });

    expect(malformed).toEqual({ ok: false, fieldErrors: { email: "Escribe un correo electrónico válido" } });
    expect(tooLong).toEqual({
      ok: false,
      fieldErrors: { password: "La contraseña no puede tener más de 72 caracteres" },
    });
    expect(await getSession(client)).toBeNull();
  });

  it("refuses non-text input as empty fields", async () => {
    expect(await signInWithForm(createAnonClient(), { email: 42, password: null })).toEqual({
      ok: false,
      fieldErrors: { email: "Escribe tu correo electrónico", password: "Escribe tu contraseña" },
    });
  });
});

// H4: the sign-out flow leaves no session behind.
describe("sign-out flow (T-05 criterion 5)", () => {
  it("ends the session: afterwards the client has no user", async () => {
    const { alice } = await setUpTwoShops();
    expect(await getSession(alice.client)).not.toBeNull();

    expect(await signOutSession(alice.client)).toEqual({ ok: true, value: null });
    expect(await getSession(alice.client)).toBeNull();
  });
});

// H3: the access decisions, with real users in each state.
describe("access decisions (T-05 criteria 2 and 3)", () => {
  it("sends a visitor from /login to the form and a signed-in user to the panel", async () => {
    const { alice } = await setUpTwoShops();

    expect(await resolveLoginAccess(createAnonClient())).toBe("form");
    expect(await resolveLoginAccess(alice.client)).toBe("panel");
  });

  it("sends a visitor without session to /login, a user without shop to the form, and one with shop to the panel", async () => {
    const { alice, aliceShopId } = await setUpTwoShops();
    const noShop = await signUpUser();

    expect(await resolvePanelAccess(createAnonClient())).toEqual({ destination: "login" });
    expect(await resolvePanelAccess(noShop.client)).toEqual({ destination: "create-shop" });
    expect(await resolvePanelAccess(alice.client)).toEqual({
      destination: "panel",
      shop: { id: aliceShopId, name: "Tienda de Alicia" },
    });
  });
});

// H4: the shop form flow validates the name and then calls create_shop.
describe("shop form flow (T-05 criterion 4)", () => {
  it("refuses an empty name with a field error and creates nothing", async () => {
    const user = await signUpUser();

    expect(await createShopFromForm(user.client, "   ")).toEqual({
      ok: false,
      fieldErrors: { name: "Escribe el nombre de tu tienda" },
    });
    expect(await getShop(user.client)).toEqual({ ok: true, value: null });
  });

  it("refuses a name longer than 120 characters with a field error and creates nothing", async () => {
    const user = await signUpUser();

    expect(await createShopFromForm(user.client, "a".repeat(121))).toEqual({
      ok: false,
      fieldErrors: { name: "El nombre no puede tener más de 120 caracteres" },
    });
    expect(await getShop(user.client)).toEqual({ ok: true, value: null });
  });

  it("creates the shop with the trimmed name for a user without one", async () => {
    const user = await signUpUser();

    const created = await createShopFromForm(user.client, "  Tienda del formulario  ");

    expect(created.ok).toBe(true);
    if (!created.ok) {
      return;
    }
    expect(await getShop(user.client)).toEqual({
      ok: true,
      value: { id: created.value, name: "Tienda del formulario" },
    });
  });

  it("refuses a second shop for a user who already has one, with the shop message", async () => {
    const { alice } = await setUpTwoShops();

    expect(await createShopFromForm(alice.client, "Segunda")).toEqual({
      ok: false,
      fieldErrors: {},
      message: "Ya perteneces a una tienda",
    });
  });

  it("refuses without a session with the sign-in message", async () => {
    expect(await createShopFromForm(createAnonClient(), "Tienda sin sesión")).toEqual({
      ok: false,
      fieldErrors: {},
      message: "Inicia sesión para continuar",
    });
  });
});
