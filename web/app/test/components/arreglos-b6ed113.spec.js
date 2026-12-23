// 050: violaciones de la tanda wf_cac6ae22-99a sobre b6ed113 (V2-G01 y V2-G06).
import { describe, it, expect } from "vitest";
import { readFileSync } from "fs";
import { fileURLToPath } from "url";
import { dirname, resolve } from "path";

const SRC = resolve(dirname(fileURLToPath(import.meta.url)), "../../src");
const lee = (p) => readFileSync(resolve(SRC, p), "utf8");

describe("V2-G01: el menú de opciones sigue en Mono al cambiar el tema con el menú abierto", () => {
  const f = lee("boot/monooptions.js");
  it("el observador vigila el class (Vue lo reescribe al sumar o quitar q-menu--dark)", () => {
    expect(f).toMatch(/attributes: true, attributeFilter: \["class"\]/);
  });
  it("solo barre por un cambio de hijos o por un q-menu que perdió la marca", () => {
    expect(f).toContain('r.type === "childList"');
    expect(f).toContain('r.target.classList.contains("q-menu") && !r.target.classList.contains(CLASE)');
    expect(f).toMatch(/if \(pendiente \|\| !registros\.some\(necesita\)\) return;/);
  });
});

describe("V2-G06: el título y la descripción de un parche recortados se leen al foco", () => {
  const f = lee("components/agents/WinUpdateTab.vue");
  it("el host del título y el enlace de la descripción abren el tooltip de su celda", () => {
    expect(f).toContain('v-dato-tip:padre.opcional="largo(props.row.title)"');
    expect(f).toContain('v-dato-tip:padre.opcional="largo(props.row.description)"');
  });
  it("solo cuando la celda corta el texto (truncateText a 50)", () => {
    expect(f).toContain('const largo = (txt) => ((txt || "").length > 50 ? txt : "");');
    expect(f).toContain("truncateText(props.row.title, 50)");
    expect(f).toContain("truncateText(props.row.description, 50)");
  });
  it("Enter y Espacio sobre el título siguen abriendo el detalle completo", () => {
    expect(f).toContain('@keydown.enter.prevent="showUpdateDetails(props.row)"');
  });
});

describe("V2-G05: los mosaicos del mapa van en grises (decisión del usuario 23-dic)", () => {
  it("la capa de mosaicos de Leaflet lleva grayscale(1)", () => {
    expect(lee("css/app.sass")).toMatch(/\n  \.leaflet-tile-pane\n    filter: grayscale\(1\)\n/);
  });
});

describe("V2-G08: las plantillas curadas no cortan el mensaje ni el detalle con «...»", () => {
  const f = readFileSync(resolve(SRC, "../../../api/observerrmm/ee/reporting/management/commands/load_curated_reports.py"), "utf8");
  it("Panel de Alertas y Estado de Chequeos muestran el texto entero, con quiebre", () => {
    expect(f).not.toMatch(/\|\s*truncate\(/);
    expect(f).toContain("<td style=\"overflow-wrap:anywhere\">{{ a.message or '—' }}</td>");
    expect(f).toContain("<td style=\"overflow-wrap:anywhere\">{{ c.more_info or '—' }}</td>");
  });
});
