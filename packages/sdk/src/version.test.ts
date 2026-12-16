import { expect, it } from "vitest";
import paquete from "../package.json";
import { VERSION_SDK } from "./version";

it("VERSION_SDK es la versión del paquete", () => {
  expect(VERSION_SDK).toBe(paquete.version);
});
