import { afterEach } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { userEvent } from "vitest/browser";

afterEach(() => {
  cleanup();
});

export { cleanup, fireEvent, render, screen, userEvent, waitFor, within };
