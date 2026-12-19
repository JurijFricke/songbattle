import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import AuthGate from "./AuthGate";
import { sessionExpiredEvent } from "../../services/api";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status });

const server = (...responses: Response[]) => {
  const fetchMock = vi.fn(async () => responses.shift() ?? json(null, 500));
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
};

const renderGate = () =>
  render(
    <AuthGate>
      <p>The game</p>
    </AuthGate>,
  );

const submit = async () => {
  await userEvent.type(await screen.findByLabelText("Username"), "alice");
  await userEvent.type(screen.getByLabelText("Password"), "secret");
  await userEvent.click(screen.getByRole("button", { name: "Log in" }));
};

describe("AuthGate", () => {
  it("shows the app straight away when login is off", async () => {
    server(json({ authRequired: false, username: null }));
    renderGate();

    expect(await screen.findByText("The game")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Log out" })).toBeNull();
  });

  it("opens the app after a correct login", async () => {
    server(
      json({ authRequired: true, username: null }),
      json({ authRequired: true, username: "alice" }),
    );
    renderGate();
    await submit();

    expect(await screen.findByText("The game")).toBeInTheDocument();
  });

  it("stays on the form and explains a wrong password", async () => {
    server(
      json({ authRequired: true, username: null }),
      json({ error: { code: 401, message: "Wrong password." } }, 401),
    );
    renderGate();
    await submit();

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Wrong password.",
    );
    expect(screen.queryByText("The game")).toBeNull();
  });

  it("returns to the form when the session expires", async () => {
    server(json({ authRequired: true, username: "alice" }));
    renderGate();
    await screen.findByText("The game");

    window.dispatchEvent(new Event(sessionExpiredEvent));

    expect(await screen.findByLabelText("Password")).toBeInTheDocument();
  });

  it("logs out", async () => {
    server(
      json({ authRequired: true, username: "alice" }),
      new Response(null, { status: 204 }),
    );
    renderGate();

    await userEvent.click(
      await screen.findByRole("button", { name: "Log out" }),
    );

    expect(await screen.findByLabelText("Password")).toBeInTheDocument();
  });

  it("explains when the server cannot be asked", async () => {
    server(json({ error: { code: 500, message: "Server down." } }, 500));
    renderGate();

    expect(await screen.findByRole("alert")).toHaveTextContent("Server down.");
  });
});
