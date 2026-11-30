import { join } from "node:path";
import { editJson, readJson } from "./store.ts";
import { home } from "./vault.ts";

/** Permits a Company has hidden because the city never archives them. Per company, saved as "city|permitId". */
const file = () => join(home(), "hidden.json");
export const permitKey = (city: string, id: string) => `${city}|${id}`;
export const readHidden = (): string[] => readJson<{ keys: string[] }>(file(), { keys: [] }).keys;
export const setHidden = (city: string, id: string, hidden: boolean) =>
  editJson<{ keys: string[] }>(file(), { keys: [] }, (s) => {
    const k = permitKey(city, id), rest = s.keys.filter((x) => x !== k);
    s.keys = hidden ? [...rest, k] : rest;
  });

/** Nicknames a Company gives its permits ("Miller kitchen"). Per company, keyed "city|permitId". Empty name clears it. */
const nickFile = () => join(home(), "nicknames.json");
export const readNicknames = (): Record<string, string> => readJson<{ names: Record<string, string> }>(nickFile(), { names: {} }).names;
export const setNickname = (city: string, id: string, name: string) =>
  editJson<{ names: Record<string, string> }>(nickFile(), { names: {} }, (s) => {
    const k = permitKey(city, id);
    if (name) s.names[k] = name; else delete s.names[k];
  });
