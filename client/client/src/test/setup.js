import "@testing-library/jest-dom/vitest";
import { afterEach } from "vitest";
import { cleanup } from "@testing-library/react";
import i18n from "../i18n";

// Тести перевіряють українські тексти інтерфейсу
i18n.changeLanguage("uk");

afterEach(() => cleanup());
