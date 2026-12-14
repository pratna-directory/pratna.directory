import assert from "node:assert/strict";
import { test } from "node:test";
import { historyStages, readableStages, rootStages } from "./stages.ts";

const stage = (language: string, form: string) => ({ language, lang_iso: "", script_iso: "", form });

test("a word's history keeps a repeated form when its language changes", () => {
  const samira = [stage("Classical Sanskrit", "সমীর"), stage("Standard Modern Bengali", "সমীর")];
  assert.equal(readableStages(samira).length, 1);
  assert.deepEqual(historyStages(samira).map((node) => node.language), ["Classical Sanskrit", "Standard Modern Bengali"]);
});

test("a word's history leaves out reconstructions, unless they're needed to make a chain", () => {
  const sara = [stage("Proto-Indo-European", "*ser-"), stage("Sanskrit", "सार"), stage("Prakrit", "सार")];
  assert.deepEqual(historyStages(sara).map((node) => node.form), ["सार", "सार"]);
  const short = [stage("Proto-Mongolic", "*sara"), stage("Mongolian", "ᠰᠠᠷᠠ")];
  assert.deepEqual(historyStages(short).map((node) => node.form), ["*sara", "ᠰᠠᠷᠠ"]);
  const same = [stage("Sanskrit", "सार"), stage("Sanskrit", "सार")];
  assert.equal(historyStages(same).length, 1);
});

test("the simple view keeps a root even when it's a reconstruction, and finds roots inside parts", () => {
  const sara = [{ ...stage("Proto-Semitic", "*ś-r-r"), root: true }, stage("Proto-Semitic", "*śarrat-"), stage("Biblical Hebrew", "שָׂרָה")];
  assert.deepEqual(readableStages(sara).map((node) => node.form), ["*ś-r-r", "שָׂרָה"]);
  const mahjabin = [{ ...stage("Arabic", "مهجبين"), parts: [[stage("Persian", "ماه")], [{ ...stage("Arabic", "ج ب ن"), root: true }, stage("Arabic", "جَبِين")]] }];
  assert.deepEqual(rootStages(mahjabin).map((node) => node.form), ["ج ب ن"]);
});
