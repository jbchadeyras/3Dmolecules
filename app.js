import * as THREE from "three";
import { TrackballControls } from "three/addons/controls/TrackballControls.js";
import { CSS2DObject, CSS2DRenderer } from "three/addons/renderers/CSS2DRenderer.js";
import { sugarCoordinateData } from "./sugar-data.js";

const elementData = {
  C: {
    name: "Carbone",
    color: 0x2b3033,
    radius: 0.42,
    compactRadius: 0.96,
    electronegativity: 2.55,
    valence: "valence habituelle : 4 liaisons",
  },
  H: {
    name: "Hydrogène",
    color: 0xf6f7f1,
    radius: 0.24,
    compactRadius: 0.68,
    electronegativity: 2.2,
    valence: "valence habituelle : 1 liaison",
  },
  O: {
    name: "Oxygène",
    color: 0xef4d5c,
    radius: 0.34,
    compactRadius: 0.86,
    electronegativity: 3.44,
    valence: "valence habituelle : 2 liaisons",
  },
  N: {
    name: "Azote",
    color: 0x4f7dff,
    radius: 0.36,
    compactRadius: 0.88,
    electronegativity: 3.04,
    valence: "valence habituelle : 3 liaisons",
  },
  S: {
    name: "Soufre",
    color: 0xf1d34f,
    radius: 0.46,
    compactRadius: 1.02,
    electronegativity: 2.58,
    valence: "valence courante : 2 à 6 liaisons selon la molécule",
  },
  Cl: {
    name: "Chlore",
    color: 0x55c66f,
    radius: 0.42,
    compactRadius: 1.0,
    electronegativity: 3.16,
    valence: "valence habituelle : 1 liaison",
  },
};

const polarBondThreshold = 0.45;

const prefixes = ["", "méth", "éth", "prop", "but", "pent", "hex", "hept", "oct", "non", "déc"];

const familyGroups = [
  { id: "common", label: "Molécules fréquentes" },
  { id: "alkanes", label: "Alcanes" },
  { id: "alkenes", label: "Alcènes" },
  { id: "alcohols", label: "Alcools" },
  { id: "aldehydes", label: "Aldéhydes" },
  { id: "ketones", label: "Cétones" },
  { id: "carboxylic-acids", label: "Acides carboxyliques" },
  { id: "cyclics", label: "Cycliques" },
  { id: "sugars", label: "Sucres" },
];

const molecules = buildMoleculeLibrary();

const container = document.querySelector("#scene-container");
const tooltip = document.querySelector("#atom-tooltip");
const familySelect = document.querySelector("#family-select");
const select = document.querySelector("#molecule-select");
const libraryCount = document.querySelector("#library-count");
const formulaSearchForm = document.querySelector("#formula-search-form");
const formulaInput = document.querySelector("#formula-input");
const formulaResults = document.querySelector("#formula-results");
const representationSelect = document.querySelector("#representation-select");
const polaritySelect = document.querySelector("#polarity-select");
const spinButton = document.querySelector("#toggle-spin");
const labelButton = document.querySelector("#toggle-labels");
const panButton = document.querySelector("#toggle-pan");
const resetButton = document.querySelector("#reset-camera");
const moleculeName = document.querySelector("#molecule-name");
const moleculeFormula = document.querySelector("#molecule-formula");
const moleculeSemi = document.querySelector("#molecule-semi");
const moleculeLewis = document.querySelector("#molecule-lewis");
const moleculeFamily = document.querySelector("#molecule-family");
const polarityPanel = document.querySelector("#polarity-panel");
const polaritySummary = document.querySelector("#polarity-summary");
const polarityList = document.querySelector("#polarity-list");
const electronegativityTable = document.querySelector("#electronegativity-table");
const lessonPoints = document.querySelector("#lesson-points");

let currentMolecule = molecules[0];
let moleculeGroup = new THREE.Group();
let moleculeCenter = new THREE.Vector3();
let atomMeshes = [];
let labelObjects = [];
let polarityObjects = [];
let autoSpin = true;
let labelsVisible = true;
let panMode = false;
let representationMode = "ball-stick";
let polarityMode = "none";
const viewOffset = { x: 0, y: 0 };
const defaultViewOffset = { x: 0, y: 0 };
const viewOffsetStrength = 0.26;
const panDrag = {
  active: false,
  pointerId: null,
  startX: 0,
  startY: 0,
  startOffsetX: 0,
  startOffsetY: 0,
};

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x111312);
scene.add(moleculeGroup);

const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 100);
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
container.appendChild(renderer.domElement);

const labelRenderer = new CSS2DRenderer();
labelRenderer.domElement.style.position = "absolute";
labelRenderer.domElement.style.inset = "0";
labelRenderer.domElement.style.pointerEvents = "none";
container.appendChild(labelRenderer.domElement);

const controls = new TrackballControls(camera, renderer.domElement);
controls.rotateSpeed = 4.2;
controls.zoomSpeed = 1.2;
controls.noPan = true;
controls.dynamicDampingFactor = 0.08;
controls.minDistance = 3.5;
controls.maxDistance = 48;

const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();

addLights();
buildFamilyFilter();
applyInitialRoute();
buildSelector();
resize();
loadMolecule(currentMolecule.id);
animate();

window.addEventListener("resize", resize);
container.addEventListener("pointerdown", handleScenePointerDown);
container.addEventListener("pointermove", handlePointerMove);
container.addEventListener("pointerup", handleScenePointerEnd);
container.addEventListener("pointercancel", handleScenePointerEnd);
container.addEventListener("lostpointercapture", handleScenePointerEnd);
container.addEventListener("pointerleave", hideTooltip);
familySelect.addEventListener("change", handleFamilyChange);
select.addEventListener("change", (event) => loadMolecule(event.target.value));
formulaSearchForm.addEventListener("submit", handleFormulaSearch);
representationSelect.addEventListener("change", handleRepresentationChange);
polaritySelect.addEventListener("change", handlePolarityChange);
spinButton.addEventListener("click", toggleSpin);
labelButton.addEventListener("click", toggleLabels);
panButton.addEventListener("click", togglePanMode);
resetButton.addEventListener("click", () => {
  resetViewOffset();
  resetCamera();
});
function atom(symbol, x, y, z) {
  return { symbol, position: new THREE.Vector3(x, y, z) };
}

function bond(from, to, order = 1) {
  return { from, to, order };
}

function buildMoleculeLibrary() {
  return [
    ...makeCommonMolecules(),
    ...range(1, 10).map(makeAlkane),
    ...range(2, 10).map(makeAlkene),
    ...range(1, 10).map(makeAlcohol),
    ...range(1, 10).map(makeAldehyde),
    ...range(3, 10).map(makeKetone),
    ...range(1, 10).map(makeCarboxylicAcid),
    ...makeCyclicMolecules(),
    ...makeSugarMolecules(),
  ];
}

function range(start, end) {
  return Array.from({ length: end - start + 1 }, (_, index) => start + index);
}

function makeCommonMolecules() {
  return [
    manualMolecule({
      id: "water",
      name: "Eau",
      formula: "H2O",
      semi: "H-O-H",
      lewis: "H-O(: :)-H",
      atoms: [atom("O", 0, 0, 0), atom("H", -0.82, 0.58, 0), atom("H", 0.82, 0.58, 0)],
      bonds: [bond(0, 1), bond(0, 2)],
      lesson: [
        "L’eau est une molécule coudée.",
        "L’oxygène porte deux doublets non liants.",
        "Les liaisons O-H sont polarisées vers l’oxygène.",
      ],
    }),
    manualMolecule({
      id: "dioxygen",
      name: "Dioxygène",
      formula: "O2",
      semi: "O=O",
      lewis: "O(: :)=O(: :)",
      atoms: [atom("O", -0.62, 0, 0), atom("O", 0.62, 0, 0)],
      bonds: [bond(0, 1, 2)],
      lesson: [
        "Le dioxygène est une molécule diatomique.",
        "Elle est indispensable à la respiration et à de nombreuses combustions.",
        "Les deux atomes identiques rendent la liaison non polarisée.",
      ],
    }),
    manualMolecule({
      id: "dinitrogen",
      name: "Diazote",
      formula: "N2",
      semi: "N≡N",
      lewis: ":N≡N:",
      atoms: [atom("N", -0.56, 0, 0), atom("N", 0.56, 0, 0)],
      bonds: [bond(0, 1, 3)],
      lesson: [
        "Le diazote est le constituant majoritaire de l’air.",
        "La triple liaison N≡N est très stable.",
        "Les deux atomes identiques rendent la molécule globalement apolaire.",
      ],
    }),
    manualMolecule({
      id: "carbon-dioxide",
      name: "Dioxyde de carbone",
      formula: "CO2",
      semi: "O=C=O",
      lewis: "O(: :)=C=O(: :)",
      atoms: [atom("O", -1.22, 0, 0), atom("C", 0, 0, 0), atom("O", 1.22, 0, 0)],
      bonds: [bond(1, 0, 2), bond(1, 2, 2)],
      lesson: [
        "Le dioxyde de carbone est linéaire.",
        "Chaque liaison C=O est polarisée, mais les dipôles se compensent dans la molécule linéaire.",
        "Il intervient dans la respiration, la combustion et l’effet de serre.",
      ],
    }),
    manualMolecule({
      id: "carbon-monoxide",
      name: "Monoxyde de carbone",
      formula: "CO",
      semi: "C≡O",
      lewis: ":C≡O:",
      atoms: [atom("C", -0.56, 0, 0), atom("O", 0.56, 0, 0)],
      bonds: [bond(0, 1, 3)],
      lesson: [
        "Le monoxyde de carbone est une molécule toxique.",
        "La liaison C-O est fortement polarisée.",
        "Il peut se former lors d’une combustion incomplète.",
      ],
    }),
    manualMolecule({
      id: "ammonia",
      name: "Ammoniac",
      formula: "NH3",
      semi: "NH3",
      lewis: "H-N(:)-H avec un troisième H",
      atoms: [atom("N", 0, 0, 0), atom("H", 0.95, 0.2, 0), atom("H", -0.42, 0.86, 0.55), atom("H", -0.42, -0.66, 0.72)],
      bonds: [bond(0, 1), bond(0, 2), bond(0, 3)],
      lesson: [
        "L’ammoniac possède une géométrie pyramidale.",
        "L’azote porte un doublet non liant.",
        "Les liaisons N-H sont polarisées vers l’azote.",
      ],
    }),
    manualMolecule({
      id: "ozone",
      name: "Ozone",
      formula: "O3",
      semi: "O-O-O",
      lewis: "O=O-O, représentation simplifiée",
      atoms: [atom("O", -0.9, 0.28, 0), atom("O", 0, -0.22, 0), atom("O", 0.9, 0.28, 0)],
      bonds: [bond(0, 1, 2), bond(1, 2)],
      lesson: [
        "L’ozone est une molécule triatomique coudée.",
        "Sa représentation de Lewis réelle fait intervenir des formes mésomères.",
        "Il est important dans la haute atmosphère.",
      ],
    }),
    manualMolecule({
      id: "hydrogen-chloride",
      name: "Chlorure d’hydrogène",
      formula: "HCl",
      semi: "H-Cl",
      lewis: "H-Cl(: : :)",
      atoms: [atom("H", -0.75, 0, 0), atom("Cl", 0.75, 0, 0)],
      bonds: [bond(0, 1)],
      lesson: [
        "La liaison H-Cl est polarisée vers le chlore.",
        "En solution aqueuse, HCl donne l’acide chlorhydrique.",
        "Le chlore porte trois doublets non liants.",
      ],
    }),
    manualMolecule({
      id: "hydrogen-sulfide",
      name: "Sulfure d’hydrogène",
      formula: "H2S",
      semi: "H-S-H",
      lewis: "H-S(: :)-H",
      atoms: [atom("S", 0, 0, 0), atom("H", -0.92, 0.52, 0), atom("H", 0.92, 0.52, 0)],
      bonds: [bond(0, 1), bond(0, 2)],
      lesson: [
        "Le sulfure d’hydrogène est coudé, comme l’eau.",
        "Le soufre est moins électronégatif que l’oxygène.",
        "Les liaisons S-H sont faiblement polarisées.",
      ],
    }),
    manualMolecule({
      id: "sulfur-dioxide",
      name: "Dioxyde de soufre",
      formula: "SO2",
      semi: "O=S=O",
      lewis: "O(: :)=S=O(: :)",
      atoms: [atom("S", 0, 0, 0), atom("O", -1.05, 0.62, 0), atom("O", 1.05, 0.62, 0)],
      bonds: [bond(0, 1, 2), bond(0, 2, 2)],
      lesson: [
        "Le dioxyde de soufre est une molécule coudée.",
        "Les liaisons S=O sont polarisées vers l’oxygène.",
        "Il fait partie des gaz impliqués dans certaines pollutions atmosphériques.",
      ],
    }),
    manualMolecule({
      id: "sulfur-trioxide",
      name: "Trioxyde de soufre",
      formula: "SO3",
      semi: "SO3",
      lewis: "trois liaisons S=O autour de S",
      atoms: [atom("S", 0, 0, 0), atom("O", 1.18, 0, 0), atom("O", -0.59, 1.02, 0), atom("O", -0.59, -1.02, 0)],
      bonds: [bond(0, 1, 2), bond(0, 2, 2), bond(0, 3, 2)],
      lesson: [
        "Le trioxyde de soufre est représenté ici sous une forme plane simplifiée.",
        "Les trois liaisons S=O sont polarisées.",
        "Il est lié à la chimie de l’acide sulfurique.",
      ],
    }),
    manualMolecule({
      id: "hydrogen-peroxide",
      name: "Peroxyde d’hydrogène",
      formula: "H2O2",
      semi: "H-O-O-H",
      lewis: "H-O(: :)-O(: :)-H",
      atoms: [atom("O", -0.62, 0, 0), atom("O", 0.62, 0, 0), atom("H", -1.18, 0.72, 0.32), atom("H", 1.18, -0.72, -0.32)],
      bonds: [bond(0, 1), bond(0, 2), bond(1, 3)],
      lesson: [
        "Le peroxyde d’hydrogène possède une liaison O-O.",
        "Chaque oxygène porte deux doublets non liants.",
        "Il est connu sous forme de solution comme eau oxygénée.",
      ],
    }),
    manualMolecule({
      id: "nitric-acid",
      name: "Acide nitrique",
      formula: "HNO3",
      semi: "H-O-NO2",
      lewis: "H-O(: :)-N(=O)-O, simplifiée",
      atoms: [atom("N", 0, 0, 0), atom("O", 1.12, 0, 0), atom("O", -0.58, 0.98, 0), atom("O", -0.58, -0.98, 0), atom("H", -1.24, -1.52, 0.18)],
      bonds: [bond(0, 1, 2), bond(0, 2, 2), bond(0, 3), bond(3, 4)],
      lesson: [
        "L’acide nitrique est un acide minéral courant en laboratoire.",
        "La formule de Lewis réelle se décrit mieux avec des formes mésomères.",
        "Les liaisons N-O et O-H sont polarisées.",
      ],
    }),
    manualMolecule({
      id: "sulfuric-acid",
      name: "Acide sulfurique",
      formula: "H2SO4",
      semi: "HO-SO2-OH",
      lewis: "H-O(: :)-S(=O)2-O(: :)-H",
      atoms: [
        atom("S", 0, 0, 0),
        atom("O", 1.14, 0.72, 0),
        atom("O", -1.14, 0.72, 0),
        atom("O", 1.0, -0.82, 0),
        atom("O", -1.0, -0.82, 0),
        atom("H", 1.72, -1.38, 0.22),
        atom("H", -1.72, -1.38, -0.22),
      ],
      bonds: [bond(0, 1, 2), bond(0, 2, 2), bond(0, 3), bond(0, 4), bond(3, 5), bond(4, 6)],
      lesson: [
        "L’acide sulfurique est un acide minéral très courant dans l’industrie.",
        "Cette représentation est volontairement simplifiée pour la visualisation.",
        "Les groupes O-H et les liaisons S-O sont fortement polarisés.",
      ],
    }),
  ];
}

function manualMolecule({ id, name, formula, semi, lewis, atoms, bonds, lesson }) {
  return finishMolecule(
    { atoms, bonds },
    {
      id,
      name,
      familyId: "common",
      family: "Molécule fréquente",
      formula,
      semi,
      lewis,
      lesson,
    },
  );
}

function makeSugarMolecules() {
  return [
    makeCoordinateSugar({
      id: "glucose",
      name: "Glucose",
      formula: "C6H12O6",
      semi: "D-glucose, conformère 3D PubChem",
      lessonLead: "Le glucose est un sucre simple très courant, source majeure d’énergie pour les cellules.",
    }),
    makeCoordinateSugar({
      id: "galactose",
      name: "Galactose",
      formula: "C6H12O6",
      semi: "D-galactose, conformère 3D PubChem",
      lessonLead: "Le galactose est un isomère du glucose, présent notamment dans le lactose.",
    }),
    makeCoordinateSugar({
      id: "fructose",
      name: "Fructose",
      formula: "C6H12O6",
      semi: "D-fructose, conformère 3D PubChem",
      lessonLead: "Le fructose est un sucre simple abondant dans les fruits.",
    }),
    makeCoordinateSugar({
      id: "ribose",
      name: "Ribose",
      formula: "C5H10O5",
      semi: "D-ribose, conformère 3D PubChem",
      lessonLead: "Le ribose est un sucre à cinq carbones présent dans l’ARN.",
    }),
    makeCoordinateSugar({
      id: "deoxyribose",
      name: "Désoxyribose",
      formula: "C5H10O4",
      semi: "2-désoxy-D-ribofuranose, conformère 3D PubChem",
      lessonLead: "Le désoxyribose est le sucre de l’ADN.",
    }),
    makeCoordinateSugar({
      id: "sucrose",
      name: "Saccharose",
      formula: "C12H22O11",
      semi: "saccharose, conformère 3D PubChem",
      lessonLead: "Le saccharose est le sucre de table, formé à partir de glucose et de fructose.",
    }),
    makeCoordinateSugar({
      id: "lactose",
      name: "Lactose",
      formula: "C12H22O11",
      semi: "lactose, conformère 3D PubChem",
      lessonLead: "Le lactose est le sucre principal du lait.",
    }),
    makeCoordinateSugar({
      id: "maltose",
      name: "Maltose",
      formula: "C12H22O11",
      semi: "maltose, conformère 3D PubChem",
      lessonLead: "Le maltose est formé par l’association de deux unités de glucose.",
    }),
  ];
}

function makeCoordinateSugar({ id, name, formula, semi, lessonLead }) {
  const source = sugarCoordinateData[id];
  const structure = {
    atoms: source.atoms.map(([symbol, x, y, z]) => atom(symbol, x, y, z)),
    bonds: source.bonds.map(([from, to, order]) => bond(from, to, order)),
  };

  return finishMolecule(structure, {
    id,
    name,
    familyId: "sugars",
    family: "Sucre",
    formula,
    semi,
    lewis: "cycle carboné avec groupes –OH ; liaisons C–C, C–O, O–H et C–H",
    cameraDistance: formula === "C12H22O11" ? 19 : 13,
    lesson: [
      lessonLead,
      "Cette molécule utilise des coordonnées 3D de référence au lieu d’une construction géométrique approximative.",
      "Les cycles et les groupes hydroxyle gardent donc une disposition spatiale réaliste pour la visualisation.",
    ],
  });
}

function makeAlkane(carbonCount) {
  const structure = createCarbonBackbone(carbonCount);
  hydrateCarbons(structure);
  return finishMolecule(structure, {
    id: `alkane-${carbonCount}`,
    name: alkaneName(carbonCount),
    familyId: "alkanes",
    family: "Alcane",
    formula: formatFormula({ C: carbonCount, H: 2 * carbonCount + 2 }),
    semi: alkaneSemi(carbonCount),
    lewis: alkaneLewis(carbonCount),
    lesson: [
      "Les alcanes ne possèdent que des liaisons simples C-C et C-H.",
      `Formule générale de la série : CnH2n+2, ici avec n = ${carbonCount}.`,
      `Chaîne carbonée : ${carbonCount} atome${carbonCount > 1 ? "s" : ""} de carbone.`,
    ],
  });
}

function makeAlkene(carbonCount) {
  const structure = createCarbonBackbone(carbonCount);
  structure.bonds[0].order = 2;
  hydrateCarbons(structure);
  return finishMolecule(structure, {
    id: `alkene-${carbonCount}`,
    name: alkeneName(carbonCount),
    familyId: "alkenes",
    family: "Alcène",
    formula: formatFormula({ C: carbonCount, H: 2 * carbonCount }),
    semi: alkeneSemi(carbonCount),
    lewis: alkeneLewis(carbonCount),
    lesson: [
      "La double liaison C=C est le groupe caractéristique des alcènes.",
      `Formule générale d’un alcène acyclique à une double liaison : CnH2n, ici n = ${carbonCount}.`,
      "La double liaison compte pour deux dans la valence du carbone.",
    ],
  });
}

function makeAlcohol(carbonCount) {
  const structure = createCarbonBackbone(carbonCount);
  addHydroxylOxygen(structure, carbonCount - 1);
  hydrateCarbons(structure);
  return finishMolecule(structure, {
    id: `alcohol-${carbonCount}`,
    name: alcoholName(carbonCount),
    familyId: "alcohols",
    family: "Alcool",
    formula: formatFormula({ C: carbonCount, H: 2 * carbonCount + 2, O: 1 }),
    semi: alcoholSemi(carbonCount),
    lewis: alcoholLewis(carbonCount),
    lesson: [
      "Le groupe caractéristique d’un alcool est le groupe hydroxyle -OH.",
      "Dans cette série, le groupe -OH est placé en bout de chaîne : ce sont des alcools primaires.",
      `Formule générale d’un alcool saturé acyclique : CnH2n+2O, ici n = ${carbonCount}.`,
    ],
  });
}

function makeAldehyde(carbonCount) {
  const structure = createCarbonBackbone(carbonCount);
  addCarbonylOxygen(structure, 0);
  hydrateCarbons(structure);
  return finishMolecule(structure, {
    id: `aldehyde-${carbonCount}`,
    name: aldehydeName(carbonCount),
    familyId: "aldehydes",
    family: "Aldéhyde",
    formula: formatFormula({ C: carbonCount, H: 2 * carbonCount, O: 1 }),
    semi: aldehydeSemi(carbonCount),
    lewis: aldehydeLewis(carbonCount),
    lesson: [
      "Le groupe caractéristique d’un aldéhyde est -CHO en bout de chaîne.",
      "Le carbone du groupe aldéhyde porte une double liaison C=O.",
      `Chaîne carbonée : ${carbonCount} atome${carbonCount > 1 ? "s" : ""} de carbone.`,
    ],
  });
}

function makeKetone(carbonCount) {
  const structure = createCarbonBackbone(carbonCount);
  addCarbonylOxygen(structure, 1);
  hydrateCarbons(structure);
  return finishMolecule(structure, {
    id: `ketone-${carbonCount}`,
    name: ketoneName(carbonCount),
    familyId: "ketones",
    family: "Cétone",
    formula: formatFormula({ C: carbonCount, H: 2 * carbonCount, O: 1 }),
    semi: ketoneSemi(carbonCount),
    lewis: ketoneLewis(carbonCount),
    lesson: [
      "Une cétone possède un groupe carbonyle C=O situé dans la chaîne.",
      "Le carbone du carbonyle est lié à deux autres carbones.",
      "La propanone est la plus petite cétone de cette série.",
    ],
  });
}

function makeCarboxylicAcid(carbonCount) {
  const structure = createCarbonBackbone(carbonCount);
  addCarbonylOxygen(structure, 0);
  addHydroxylOxygen(structure, 0);
  hydrateCarbons(structure);
  return finishMolecule(structure, {
    id: `acid-${carbonCount}`,
    name: carboxylicAcidName(carbonCount),
    familyId: "carboxylic-acids",
    family: "Acide carboxylique",
    formula: formatFormula({ C: carbonCount, H: 2 * carbonCount, O: 2 }),
    semi: carboxylicAcidSemi(carbonCount),
    lewis: carboxylicAcidLewis(carbonCount),
    lesson: [
      "Le groupe carboxyle -COOH caractérise les acides carboxyliques.",
      "Ce groupe associe une double liaison C=O et une liaison O-H.",
      `Formule générale de cette série saturée : CnH2nO2, ici n = ${carbonCount}.`,
    ],
  });
}

function makeCyclicMolecules() {
  return [
    ...range(3, 10).map(makeCycloalkane),
    makeCyclohexene(),
    makeBenzene(),
    makeToluene(),
    makePhenol(),
    makeCyclohexanol(),
  ];
}

function makeCycloalkane(carbonCount) {
  const structure = createCarbonRing(carbonCount);
  hydrateCarbons(structure);
  return finishMolecule(structure, {
    id: `cycloalkane-${carbonCount}`,
    name: cycloalkaneName(carbonCount),
    familyId: "cyclics",
    family: "Cyclique",
    formula: formatFormula({ C: carbonCount, H: 2 * carbonCount }),
    semi: `(CH2)${carbonCount} en cycle`,
    lewis: `(CH2)${carbonCount} en cycle`,
    lesson: [
      "Un cycloalcane est une chaîne carbonée refermée en cycle.",
      "Chaque carbone du cycle est lié à deux carbones voisins.",
      `Formule générale des cycloalcanes monocycliques saturés : CnH2n, ici n = ${carbonCount}.`,
    ],
  });
}

function makeCyclohexene() {
  const structure = createCarbonRing(6);
  structure.bonds[0].order = 2;
  hydrateCarbons(structure);
  return finishMolecule(structure, {
    id: "cyclohexene",
    name: "Cyclohexène",
    familyId: "cyclics",
    family: "Cyclique",
    formula: formatFormula({ C: 6, H: 10 }),
    semi: "C6H10, cycle avec une liaison C=C",
    lewis: "cycle C6 avec une liaison C=C",
    lesson: [
      "Le cyclohexène combine un cycle carboné et une double liaison C=C.",
      "La double liaison enlève deux hydrogènes par rapport au cyclohexane.",
      "Il appartient aux molécules cycliques insaturées.",
    ],
  });
}

function makeBenzene() {
  const structure = createCarbonRing(6, { aromatic: true });
  setAlternatingDoubleBonds(structure);
  hydrateCarbons(structure);
  return finishMolecule(structure, {
    id: "benzene",
    name: "Benzène",
    familyId: "cyclics",
    family: "Cyclique aromatique",
    formula: formatFormula({ C: 6, H: 6 }),
    semi: "C6H6, cycle aromatique",
    lewis: "cycle C6 avec 3 doubles liaisons alternées",
    lesson: [
      "Le benzène est le cycle aromatique de référence.",
      "Sa représentation de Lewis simplifiée montre trois doubles liaisons alternées.",
      "Tous les carbones du cycle sont équivalents dans le modèle aromatique réel.",
    ],
  });
}

function makeToluene() {
  const structure = createCarbonRing(6, { aromatic: true });
  setAlternatingDoubleBonds(structure);
  const direction = outwardDirection(structure, 0);
  const methylIndex = addAtom(structure, "C", structure.atoms[0].position.clone().add(direction.clone().multiplyScalar(1.45)));
  structure.bonds.push(bond(0, methylIndex));
  hydrateCarbons(structure);
  return finishMolecule(structure, {
    id: "toluene",
    name: "Toluène",
    familyId: "cyclics",
    family: "Cyclique aromatique",
    formula: formatFormula({ C: 7, H: 8 }),
    semi: "C6H5-CH3",
    lewis: "cycle benzénique-CH3",
    lesson: [
      "Le toluène est un benzène portant un groupe méthyle -CH3.",
      "Il illustre la substitution d’un hydrogène du cycle aromatique.",
      "Le noyau benzénique conserve ses doubles liaisons alternées dans la représentation simplifiée.",
    ],
  });
}

function makePhenol() {
  const structure = createCarbonRing(6, { aromatic: true });
  setAlternatingDoubleBonds(structure);
  addHydroxylOxygenInDirection(structure, 0, outwardDirection(structure, 0));
  hydrateCarbons(structure);
  return finishMolecule(structure, {
    id: "phenol",
    name: "Phénol",
    familyId: "cyclics",
    family: "Cyclique aromatique",
    formula: formatFormula({ C: 6, H: 6, O: 1 }),
    semi: "C6H5-OH",
    lewis: "cycle benzénique-O(: :)-H",
    lesson: [
      "Le phénol possède un groupe -OH directement fixé sur un cycle benzénique.",
      "Ce n’est pas un alcool ordinaire : le -OH est porté par un carbone aromatique.",
      "Les liaisons O-H et C-O sont nettement polarisées.",
    ],
  });
}

function makeCyclohexanol() {
  const structure = createCarbonRing(6);
  addHydroxylOxygenInDirection(structure, 0, outwardDirection(structure, 0));
  hydrateCarbons(structure);
  return finishMolecule(structure, {
    id: "cyclohexanol",
    name: "Cyclohexanol",
    familyId: "cyclics",
    family: "Cyclique alcool",
    formula: formatFormula({ C: 6, H: 12, O: 1 }),
    semi: "C6H11-OH",
    lewis: "cycle C6H11-O(: :)-H",
    lesson: [
      "Le cyclohexanol est un cycloalcane portant un groupe hydroxyle -OH.",
      "Il permet de comparer un alcool cyclique et un alcool à chaîne ouverte.",
      "Le groupe -OH crée des liaisons polarisées C-O et O-H.",
    ],
  });
}

function createCarbonBackbone(carbonCount) {
  const atoms = carbonPositions(carbonCount).map((position) => ({
    symbol: "C",
    position,
  }));
  const bonds = [];
  for (let index = 0; index < carbonCount - 1; index += 1) {
    bonds.push(bond(index, index + 1));
  }
  return { atoms, bonds };
}

function createCarbonRing(carbonCount, options = {}) {
  const radius = 1.45 / (2 * Math.sin(Math.PI / carbonCount));
  const atoms = range(0, carbonCount - 1).map((index) => {
    const angle = -Math.PI / 2 + (index / carbonCount) * Math.PI * 2;
    const z = options.aromatic ? 0 : index % 2 === 0 ? 0.18 : -0.18;
    return {
      symbol: "C",
      position: new THREE.Vector3(Math.cos(angle) * radius, Math.sin(angle) * radius, z),
    };
  });

  const bonds = atoms.map((_, index) => bond(index, (index + 1) % carbonCount));
  return { atoms, bonds };
}

function setAlternatingDoubleBonds(structure) {
  structure.bonds.forEach((bondData, index) => {
    bondData.order = index % 2 === 0 ? 2 : 1;
  });
}

function carbonPositions(carbonCount) {
  const spacing = 1.45;
  return range(0, carbonCount - 1).map((index) => {
    const x = (index - (carbonCount - 1) / 2) * spacing;
    const y = carbonCount === 1 ? 0 : index % 2 === 0 ? 0.32 : -0.32;
    return new THREE.Vector3(x, y, 0);
  });
}

function addCarbonylOxygen(structure, carbonIndex) {
  const carbon = structure.atoms[carbonIndex].position;
  const oxygenIndex = addAtom(structure, "O", carbon.clone().add(new THREE.Vector3(0, 0.98, 0.78)));
  structure.bonds.push(bond(carbonIndex, oxygenIndex, 2));
}

function addHydroxylOxygen(structure, carbonIndex) {
  const carbon = structure.atoms[carbonIndex].position;
  const oxygenIndex = addAtom(structure, "O", carbon.clone().add(new THREE.Vector3(0, -1.05, -0.62)));
  const hydrogenIndex = addAtom(structure, "H", carbon.clone().add(new THREE.Vector3(0.34, -1.84, -1.05)));
  structure.bonds.push(bond(carbonIndex, oxygenIndex));
  structure.bonds.push(bond(oxygenIndex, hydrogenIndex));
}

function addHydroxylOxygenInDirection(structure, carbonIndex, direction) {
  const carbon = structure.atoms[carbonIndex].position;
  const side = new THREE.Vector3(-direction.y, direction.x, 0).normalize();
  const oxygenIndex = addAtom(structure, "O", carbon.clone().add(direction.clone().multiplyScalar(1.28)));
  const hydrogenIndex = addAtom(
    structure,
    "H",
    structure.atoms[oxygenIndex].position.clone().add(direction.clone().multiplyScalar(0.62)).add(side.multiplyScalar(0.34)),
  );
  structure.bonds.push(bond(carbonIndex, oxygenIndex));
  structure.bonds.push(bond(oxygenIndex, hydrogenIndex));
}

function outwardDirection(structure, carbonIndex) {
  const carbon = structure.atoms[carbonIndex].position;
  const center = new THREE.Box3()
    .setFromPoints(structure.atoms.filter((atomData) => atomData.symbol === "C").map((atomData) => atomData.position))
    .getCenter(new THREE.Vector3());
  return carbon.clone().sub(center).normalize();
}

function addAtom(structure, symbol, position) {
  structure.atoms.push({ symbol, position });
  return structure.atoms.length - 1;
}

function hydrateCarbons(structure) {
  const carbonIndices = structure.atoms
    .map((atomData, index) => (atomData.symbol === "C" ? index : null))
    .filter((index) => index !== null);

  carbonIndices.forEach((carbonIndex) => {
    hydrateSpecificCarbon(structure, carbonIndex);
  });
}

function hydrateSpecificCarbon(structure, carbonIndex) {
  const usedValence = structure.bonds
    .filter((bondData) => bondData.from === carbonIndex || bondData.to === carbonIndex)
    .reduce((total, bondData) => total + bondData.order, 0);
  const hydrogenCount = Math.max(0, 4 - usedValence);
  const directions = hydrogenDirections(structure, carbonIndex, hydrogenCount);

  directions.forEach((direction) => {
    const carbon = structure.atoms[carbonIndex].position;
    const hydrogenIndex = addAtom(structure, "H", carbon.clone().add(direction.multiplyScalar(1.08)));
    structure.bonds.push(bond(carbonIndex, hydrogenIndex));
  });
}

function hydrogenDirections(structure, carbonIndex, hydrogenCount) {
  if (hydrogenCount === 0) {
    return [];
  }

  const carbon = structure.atoms[carbonIndex].position;
  const heavyVectors = structure.bonds
    .filter((bondData) => bondData.from === carbonIndex || bondData.to === carbonIndex)
    .map((bondData) => (bondData.from === carbonIndex ? bondData.to : bondData.from))
    .filter((atomIndex) => structure.atoms[atomIndex].symbol !== "H")
    .map((atomIndex) => structure.atoms[atomIndex].position.clone().sub(carbon).normalize());

  if (heavyVectors.length === 0) {
    return [
      new THREE.Vector3(1, 1, 1),
      new THREE.Vector3(-1, -1, 1),
      new THREE.Vector3(-1, 1, -1),
      new THREE.Vector3(1, -1, -1),
    ]
      .slice(0, hydrogenCount)
      .map((direction) => direction.normalize());
  }

  const sum = heavyVectors.reduce((total, vector) => total.add(vector), new THREE.Vector3(0, 0, 0));
  const outward = sum.lengthSq() > 0.0001 ? sum.negate().normalize() : new THREE.Vector3(0, 0, 1);
  const reference = Math.abs(outward.z) < 0.85 ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(0, 1, 0);
  const sideA = new THREE.Vector3().crossVectors(outward, reference).normalize();
  const sideB = new THREE.Vector3().crossVectors(outward, sideA).normalize();

  if (hydrogenCount === 1) {
    return [outward];
  }

  if (hydrogenCount === 2) {
    return [
      outward.clone().multiplyScalar(0.72).add(sideA.clone().multiplyScalar(0.7)).normalize(),
      outward.clone().multiplyScalar(0.72).add(sideA.clone().multiplyScalar(-0.7)).normalize(),
    ];
  }

  return [
    outward,
    outward.clone().multiplyScalar(-0.25).add(sideA.clone().multiplyScalar(0.86)).add(sideB.clone().multiplyScalar(0.44)).normalize(),
    outward.clone().multiplyScalar(-0.25).add(sideA.clone().multiplyScalar(-0.86)).add(sideB.clone().multiplyScalar(0.44)).normalize(),
  ].slice(0, hydrogenCount);
}

function finishMolecule(structure, metadata) {
  centerStructure(structure);
  const carbonCount = structure.atoms.filter((atomData) => atomData.symbol === "C").length;
  return {
    ...metadata,
    familyLabel: familyGroups.find((family) => family.id === metadata.familyId)?.label ?? metadata.family,
    cameraDistance: metadata.cameraDistance ?? Math.max(9, carbonCount * 1.35 + 7),
    atoms: structure.atoms,
    bonds: structure.bonds,
  };
}

function centerStructure(structure) {
  const box = new THREE.Box3().setFromPoints(structure.atoms.map((atomData) => atomData.position));
  const center = box.getCenter(new THREE.Vector3());
  structure.atoms.forEach((atomData) => atomData.position.sub(center));
}

function formatFormula({ C = 0, H = 0, O = 0 }) {
  return [
    formulaPart("C", C),
    formulaPart("H", H),
    formulaPart("O", O),
  ]
    .filter(Boolean)
    .join("");
}

function formulaPart(symbol, count) {
  if (!count) {
    return "";
  }
  return `${symbol}${count > 1 ? count : ""}`;
}

function repeatedMethylene(count) {
  if (count <= 0) {
    return "";
  }
  return count === 1 ? "CH2-" : `(CH2)${count}-`;
}

function alkaneName(carbonCount) {
  const names = ["", "Méthane", "Éthane", "Propane", "Butane", "Pentane", "Hexane", "Heptane", "Octane", "Nonane", "Décane"];
  return names[carbonCount];
}

function alkeneName(carbonCount) {
  if (carbonCount === 2) {
    return "Éthène";
  }
  if (carbonCount === 3) {
    return "Propène";
  }
  return `${capitalize(prefixes[carbonCount])}-1-ène`;
}

function alcoholName(carbonCount) {
  if (carbonCount === 1) {
    return "Méthanol";
  }
  if (carbonCount === 2) {
    return "Éthanol";
  }
  return `${capitalize(prefixes[carbonCount])}an-1-ol`;
}

function aldehydeName(carbonCount) {
  return `${capitalize(prefixes[carbonCount])}anal`;
}

function ketoneName(carbonCount) {
  return carbonCount === 3 ? "Propanone" : `${capitalize(prefixes[carbonCount])}an-2-one`;
}

function carboxylicAcidName(carbonCount) {
  const stems = ["", "méthanoïque", "éthanoïque", "propanoïque", "butanoïque", "pentanoïque", "hexanoïque", "heptanoïque", "octanoïque", "nonanoïque", "décanoïque"];
  return `Acide ${stems[carbonCount]}`;
}

function cycloalkaneName(carbonCount) {
  return `Cyclo${alkaneName(carbonCount).toLowerCase()}`;
}

function alkaneSemi(carbonCount) {
  if (carbonCount === 1) {
    return "CH4";
  }
  if (carbonCount === 2) {
    return "CH3-CH3";
  }
  return `CH3-${repeatedMethylene(carbonCount - 2)}CH3`;
}

function alkaneLewis(carbonCount) {
  return alkaneSemi(carbonCount);
}

function alkeneSemi(carbonCount) {
  if (carbonCount === 2) {
    return "CH2=CH2";
  }
  if (carbonCount === 3) {
    return "CH2=CH-CH3";
  }
  return `CH2=CH-${repeatedMethylene(carbonCount - 3)}CH3`;
}

function alkeneLewis(carbonCount) {
  return alkeneSemi(carbonCount);
}

function alcoholSemi(carbonCount) {
  if (carbonCount === 1) {
    return "CH3-OH";
  }
  if (carbonCount === 2) {
    return "CH3-CH2-OH";
  }
  return `CH3-${repeatedMethylene(carbonCount - 2)}CH2-OH`;
}

function alcoholLewis(carbonCount) {
  if (carbonCount === 1) {
    return "CH3-O(: :)-H";
  }
  if (carbonCount === 2) {
    return "CH3-CH2-O(: :)-H";
  }
  return `CH3-${repeatedMethylene(carbonCount - 2)}CH2-O(: :)-H`;
}

function aldehydeSemi(carbonCount) {
  if (carbonCount === 1) {
    return "H-CHO";
  }
  if (carbonCount === 2) {
    return "CH3-CHO";
  }
  return `CH3-${repeatedMethylene(carbonCount - 2)}CHO`;
}

function aldehydeLewis(carbonCount) {
  if (carbonCount === 1) {
    return "H-C(=O: :)-H";
  }
  const chain = carbonCount === 2 ? "CH3-" : `CH3-${repeatedMethylene(carbonCount - 2)}`;
  return `${chain}C(=O: :)-H`;
}

function ketoneSemi(carbonCount) {
  if (carbonCount === 3) {
    return "CH3-CO-CH3";
  }
  return `CH3-CO-${repeatedMethylene(carbonCount - 3)}CH3`;
}

function ketoneLewis(carbonCount) {
  const left = "CH3-";
  const right = carbonCount === 3 ? "CH3" : `${repeatedMethylene(carbonCount - 3)}CH3`;
  return `${left}C(=O: :)-${right}`;
}

function carboxylicAcidSemi(carbonCount) {
  if (carbonCount === 1) {
    return "H-COOH";
  }
  if (carbonCount === 2) {
    return "CH3-COOH";
  }
  return `CH3-${repeatedMethylene(carbonCount - 2)}COOH`;
}

function carboxylicAcidLewis(carbonCount) {
  const chain = carbonCount === 1 ? "H-" : carbonCount === 2 ? "CH3-" : `CH3-${repeatedMethylene(carbonCount - 2)}`;
  return `${chain}C(=O: :)-O(: :)-H`;
}

function capitalize(value) {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

function addLights() {
  const ambient = new THREE.HemisphereLight(0xffffff, 0x202720, 2.5);
  scene.add(ambient);

  const key = new THREE.DirectionalLight(0xffffff, 3.2);
  key.position.set(4, 7, 5);
  key.castShadow = true;
  scene.add(key);

  const fill = new THREE.PointLight(0x7bdcb5, 16, 11);
  fill.position.set(-4, -2, 4);
  scene.add(fill);
}

function buildFamilyFilter() {
  const allOption = document.createElement("option");
  allOption.value = "all";
  allOption.textContent = "Toutes les familles";
  familySelect.appendChild(allOption);

  familyGroups.forEach((family) => {
    const option = document.createElement("option");
    option.value = family.id;
    option.textContent = family.label;
    familySelect.appendChild(option);
  });
}

function applyInitialRoute() {
  const params = new URLSearchParams(window.location.search);
  const requestedFamily = params.get("family");
  const requestedMolecule = params.get("molecule");
  const requestedRepresentation = params.get("representation");
  const requestedPolarity = params.get("polarity");
  const matchingMolecule = molecules.find((molecule) => molecule.id === requestedMolecule);

  if (["ball-stick", "space-fill"].includes(requestedRepresentation)) {
    representationMode = requestedRepresentation;
    representationSelect.value = requestedRepresentation;
  }

  if (["none", "bonds", "electronegativity", "both"].includes(requestedPolarity)) {
    polarityMode = requestedPolarity;
    polaritySelect.value = requestedPolarity;
  }

  if (matchingMolecule) {
    currentMolecule = matchingMolecule;
    familySelect.value = requestedFamily === "all" ? "all" : matchingMolecule.familyId;
    return;
  }

  if (familyGroups.some((family) => family.id === requestedFamily)) {
    familySelect.value = requestedFamily;
  }
}

function buildSelector() {
  const visibleMolecules = getVisibleMolecules();
  select.replaceChildren();

  const groups = familyGroups.filter((family) =>
    visibleMolecules.some((molecule) => molecule.familyId === family.id),
  );

  groups.forEach((family) => {
    const optionGroup = document.createElement("optgroup");
    optionGroup.label = family.label;

    visibleMolecules
      .filter((molecule) => molecule.familyId === family.id)
      .forEach((molecule) => {
        const option = document.createElement("option");
        option.value = molecule.id;
        option.textContent = `${molecule.name} (${molecule.formula})`;
        optionGroup.appendChild(option);
      });

    select.appendChild(optionGroup);
  });

  if (!visibleMolecules.some((molecule) => molecule.id === currentMolecule.id)) {
    currentMolecule = visibleMolecules[0];
  }
  select.value = currentMolecule.id;
  libraryCount.textContent = `${visibleMolecules.length} molécule${visibleMolecules.length > 1 ? "s" : ""} disponible${visibleMolecules.length > 1 ? "s" : ""}`;
}

function getVisibleMolecules() {
  if (familySelect.value === "all") {
    return molecules;
  }
  return molecules.filter((molecule) => molecule.familyId === familySelect.value);
}

function handleFamilyChange() {
  buildSelector();
  loadMolecule(currentMolecule.id);
}

function handleFormulaSearch(event) {
  event.preventDefault();
  const query = formulaInput.value.trim();
  const parsed = parseFormula(query);
  const matches = parsed ? findByFormula(parsed) : findByName(query);

  if (matches.length === 0) {
    renderFormulaMessage("Aucune molécule de la base ne correspond encore à cette recherche.");
    return;
  }

  if (matches.length === 1) {
    selectMatchedMolecule(matches[0]);
    renderFormulaMessage(`${matches[0].name} sélectionnée.`);
    return;
  }

  formulaResults.replaceChildren(
    resultMessage(`${matches.length} molécules possibles :`),
    ...matches.map((molecule) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "formula-result-button";
      button.textContent = `${molecule.name} · ${molecule.family}`;
      button.addEventListener("click", () => {
        selectMatchedMolecule(molecule);
        renderFormulaMessage(`${molecule.name} sélectionnée.`);
      });
      return button;
    }),
  );
}

function findByFormula(parsedFormula) {
  const key = canonicalFormula(parsedFormula);
  return molecules.filter((molecule) => canonicalFormula(parseFormula(molecule.formula)) === key);
}

function findByName(query) {
  const normalizedQuery = normalizeSearchText(query);
  if (!normalizedQuery) {
    return [];
  }
  return molecules.filter((molecule) => {
    const searchable = normalizeSearchText(`${molecule.name} ${molecule.family} ${molecule.familyLabel ?? ""}`);
    return searchable.includes(normalizedQuery);
  });
}

function selectMatchedMolecule(molecule) {
  familySelect.value = molecule.familyId;
  currentMolecule = molecule;
  buildSelector();
  loadMolecule(molecule.id);
}

function renderFormulaMessage(message) {
  formulaResults.replaceChildren(resultMessage(message));
}

function resultMessage(message) {
  const element = document.createElement("p");
  element.textContent = message;
  return element;
}

function parseFormula(value) {
  const normalized = value.replace(/\s+/g, "");
  if (!normalized) {
    return null;
  }

  const matches = [...normalized.matchAll(/([A-Z][a-z]?)(\d*)/g)];
  if (matches.length === 0 || matches.map((match) => match[0]).join("") !== normalized) {
    return null;
  }

  if (matches.some((match) => !elementData[match[1]])) {
    return null;
  }

  return matches.reduce((formula, match) => {
    const symbol = match[1];
    const count = match[2] ? Number(match[2]) : 1;

    if (!Number.isInteger(count) || count < 1) {
      return formula;
    }

    formula[symbol] = (formula[symbol] ?? 0) + count;
    return formula;
  }, {});
}

function normalizeSearchText(value) {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function canonicalFormula(formula) {
  if (!formula || Object.keys(formula).length === 0) {
    return "";
  }

  const symbols = Object.keys(formula).sort((a, b) => {
    const priority = { C: 0, H: 1 };
    return (priority[a] ?? 2) - (priority[b] ?? 2) || a.localeCompare(b);
  });

  return symbols.map((symbol) => `${symbol}${formula[symbol]}`).join("");
}

function handleRepresentationChange() {
  representationMode = representationSelect.value;
  loadMolecule(currentMolecule.id);
}

function loadMolecule(id) {
  currentMolecule = molecules.find((molecule) => molecule.id === id) ?? molecules[0];
  select.value = currentMolecule.id;
  clearMolecule();
  moleculeCenter = new THREE.Box3().setFromPoints(currentMolecule.atoms.map((atomData) => atomData.position)).getCenter(new THREE.Vector3());

  currentMolecule.atoms.forEach((atomData, index) => {
    const mesh = createAtom(atomData, index);
    moleculeGroup.add(mesh);
    atomMeshes.push(mesh);

    const label = createAtomLabel(atomData);
    label.position.set(0, getAtomRadius(atomData.symbol) + 0.2, 0);
    mesh.add(label);
    labelObjects.push({ label, atomData });
  });

  if (representationMode === "ball-stick") {
    currentMolecule.bonds.forEach((bondData) => {
      const from = getCenteredPosition(currentMolecule.atoms[bondData.from]);
      const to = getCenteredPosition(currentMolecule.atoms[bondData.to]);
      createBond(from, to, bondData.order).forEach((mesh) => moleculeGroup.add(mesh));
    });
  }

  updatePolarityOverlays();
  updateAtomLabels();
  updateInfoPanel();
  resetCamera();
}

function clearMolecule() {
  atomMeshes = [];
  labelObjects = [];
  polarityObjects = [];
  while (moleculeGroup.children.length > 0) {
    const child = moleculeGroup.children[0];
    moleculeGroup.remove(child);
    disposeObject(child);
  }
}

function createAtom(atomData, index) {
  const data = elementData[atomData.symbol];
  const geometry = new THREE.SphereGeometry(getAtomRadius(atomData.symbol), 56, 36);
  const material = new THREE.MeshStandardMaterial({
    color: data.color,
    metalness: atomData.symbol === "C" ? 0.18 : 0.02,
    roughness: 0.42,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.copy(getCenteredPosition(atomData));
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  mesh.userData = { atomData, index };
  return mesh;
}

function getCenteredPosition(atomData) {
  return atomData.position.clone().sub(moleculeCenter);
}

function getAtomRadius(symbol) {
  const data = elementData[symbol];
  return representationMode === "space-fill" ? data.compactRadius : data.radius;
}

function createAtomLabel(atomData) {
  const element = document.createElement("div");
  element.className = "atom-label";
  element.textContent = getAtomLabelText(atomData);
  element.hidden = !labelsVisible;
  return new CSS2DObject(element);
}

function getAtomLabelText(atomData) {
  const data = elementData[atomData.symbol];
  if (polarityMode === "electronegativity" || polarityMode === "both") {
    return `${atomData.symbol} ${data.electronegativity.toFixed(2)}`;
  }
  return atomData.symbol;
}

function updateAtomLabels() {
  labelObjects.forEach(({ label, atomData }) => {
    label.element.textContent = getAtomLabelText(atomData);
    label.element.classList.toggle("electronegativity", polarityMode === "electronegativity" || polarityMode === "both");
    label.element.hidden = !labelsVisible;
  });
}

function createBond(from, to, order) {
  const direction = new THREE.Vector3().subVectors(to, from);
  const length = direction.length();
  const center = new THREE.Vector3().addVectors(from, to).multiplyScalar(0.5);
  const normal = getOffsetNormal(direction);
  const offsets = getBondOffsets(order, normal);

  return offsets.map((offset) => {
    const geometry = new THREE.CylinderGeometry(0.08, 0.08, length, 24);
    const material = new THREE.MeshStandardMaterial({
      color: 0xc5cec5,
      metalness: 0.05,
      roughness: 0.35,
    });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.copy(center).add(offset);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.clone().normalize());
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  });
}

function getOffsetNormal(direction) {
  const reference = Math.abs(direction.y) < 0.85 ? new THREE.Vector3(0, 1, 0) : new THREE.Vector3(1, 0, 0);
  return new THREE.Vector3().crossVectors(direction, reference).normalize();
}

function getBondOffsets(order, normal) {
  if (order === 2) {
    return [normal.clone().multiplyScalar(-0.11), normal.clone().multiplyScalar(0.11)];
  }
  if (order === 3) {
    return [
      normal.clone().multiplyScalar(-0.16),
      new THREE.Vector3(0, 0, 0),
      normal.clone().multiplyScalar(0.16),
    ];
  }
  return [new THREE.Vector3(0, 0, 0)];
}

function updatePolarityOverlays() {
  clearPolarityObjects();

  if (polarityMode !== "bonds" && polarityMode !== "both") {
    return;
  }

  getPolarBonds().forEach((polarBond) => {
    createDipoleOverlay(polarBond).forEach((object) => {
      moleculeGroup.add(object);
      polarityObjects.push(object);
    });
  });
}

function clearPolarityObjects() {
  polarityObjects.forEach((object) => {
    moleculeGroup.remove(object);
    disposeObject(object);
  });
  polarityObjects = [];
}

function getPolarBonds() {
  return currentMolecule.bonds
    .map((bondData) => {
      const fromAtom = currentMolecule.atoms[bondData.from];
      const toAtom = currentMolecule.atoms[bondData.to];
      const fromElectronegativity = elementData[fromAtom.symbol].electronegativity;
      const toElectronegativity = elementData[toAtom.symbol].electronegativity;
      const difference = Math.abs(fromElectronegativity - toElectronegativity);

      if (difference < polarBondThreshold) {
        return null;
      }

      const negativeIndex = fromElectronegativity > toElectronegativity ? bondData.from : bondData.to;
      const positiveIndex = negativeIndex === bondData.from ? bondData.to : bondData.from;

      return {
        ...bondData,
        difference,
        negativeIndex,
        positiveIndex,
        negativeAtom: currentMolecule.atoms[negativeIndex],
        positiveAtom: currentMolecule.atoms[positiveIndex],
      };
    })
    .filter(Boolean);
}

function createDipoleOverlay(polarBond) {
  const positive = getCenteredPosition(polarBond.positiveAtom);
  const negative = getCenteredPosition(polarBond.negativeAtom);
  const direction = new THREE.Vector3().subVectors(negative, positive);
  const distance = direction.length();
  const normal = getOffsetNormal(direction).multiplyScalar(0.44);
  const start = positive.clone().add(direction.clone().normalize().multiplyScalar(distance * 0.28)).add(normal);
  const arrowLength = distance * 0.48;
  const arrow = createDipoleArrow(start, direction.clone().normalize(), arrowLength);

  const positiveLabel = createDipoleLabel("δ+");
  positiveLabel.position.copy(positive).add(normal).add(new THREE.Vector3(0, 0.34, 0));

  const directionLabel = createDipoleLabel("→");
  directionLabel.element.classList.add("dipole-arrow-label");
  directionLabel.position.copy(positive).lerp(negative, 0.5).add(normal).add(new THREE.Vector3(0, 0.34, 0));

  const negativeLabel = createDipoleLabel("δ−");
  negativeLabel.position.copy(negative).add(normal).add(new THREE.Vector3(0, 0.34, 0));

  return [arrow, positiveLabel, directionLabel, negativeLabel];
}

function createDipoleArrow(start, direction, length) {
  const group = new THREE.Group();
  const coneHeight = Math.min(0.22, length * 0.32);
  const shaftLength = Math.max(0.12, length - coneHeight);
  const material = new THREE.MeshBasicMaterial({
    color: 0x7bdcb5,
    depthTest: false,
    depthWrite: false,
    transparent: true,
    opacity: 0.96,
  });
  const quaternion = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction);

  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, shaftLength, 16), material);
  shaft.quaternion.copy(quaternion);
  shaft.position.copy(start).add(direction.clone().multiplyScalar(shaftLength / 2));
  shaft.renderOrder = 12;
  group.add(shaft);

  const cone = new THREE.Mesh(new THREE.ConeGeometry(0.095, coneHeight, 20), material.clone());
  cone.quaternion.copy(quaternion);
  cone.position.copy(start).add(direction.clone().multiplyScalar(shaftLength + coneHeight / 2));
  cone.renderOrder = 12;
  group.add(cone);

  group.renderOrder = 12;
  return group;
}

function createDipoleLabel(text) {
  const element = document.createElement("div");
  element.className = "dipole-label";
  element.textContent = text;
  return new CSS2DObject(element);
}

function updatePolarityPanel() {
  const polarBonds = getPolarBonds();
  polarityPanel.classList.toggle("muted-panel", polarityMode === "none");

  if (polarityMode === "none") {
    polaritySummary.textContent = "Affichage masqué. Les liaisons C-O et O-H seront mises en évidence dans les modes de polarité.";
  } else if (polarBonds.length === 0) {
    polaritySummary.textContent = "Aucune liaison nettement polarisée dans cette représentation. Les liaisons C-H sont très faiblement polarisées.";
  } else {
    polaritySummary.textContent = "Les flèches indiquent la polarisation vers l’atome le plus électronégatif.";
  }

  polarityList.replaceChildren(
    ...polarBonds.map((polarBond) => {
      const item = document.createElement("li");
      const positive = polarBond.positiveAtom.symbol;
      const negative = polarBond.negativeAtom.symbol;
      item.textContent = `${positive}δ+ → ${negative}δ−, Δχ = ${polarBond.difference.toFixed(2)}`;
      return item;
    }),
  );

  const presentSymbols = [...new Set(currentMolecule.atoms.map((atomData) => atomData.symbol))];
  electronegativityTable.replaceChildren(
    ...presentSymbols.map((symbol) => {
      const row = document.createElement("div");
      row.innerHTML = `<span>${symbol}</span><strong>${elementData[symbol].electronegativity.toFixed(2)}</strong>`;
      return row;
    }),
  );
  electronegativityTable.hidden = polarityMode !== "electronegativity" && polarityMode !== "both";
}

function updateInfoPanel() {
  moleculeName.textContent = currentMolecule.name;
  moleculeFormula.textContent = currentMolecule.formula;
  moleculeSemi.textContent = currentMolecule.semi;
  moleculeLewis.replaceChildren(createClassicLewisFormula(currentMolecule));
  moleculeFamily.textContent = currentMolecule.family;
  updatePolarityPanel();
  lessonPoints.replaceChildren(
    ...currentMolecule.lesson.map((point) => {
      const item = document.createElement("li");
      item.textContent = point;
      return item;
    }),
  );
}

function createClassicLewisFormula(molecule) {
  const wrapper = document.createElement("div");
  wrapper.className = "lewis-classic";

  const formula = document.createElement("div");
  formula.className = "lewis-classic-formula";
  formula.replaceChildren(...renderClassicLewis(getClassicLewisText(molecule)));
  wrapper.appendChild(formula);

  const hint = getClassicLewisHint(molecule);
  if (hint) {
    const note = document.createElement("p");
    note.className = "lewis-classic-note";
    note.textContent = hint;
    wrapper.appendChild(note);
  }

  return wrapper;
}

function renderClassicLewis(text) {
  if (isDescriptiveLewis(text)) {
    return [createLewisTextRun(text)];
  }

  const nodes = [];
  const atomPattern = /(:)?(Cl|O|N|S)(\(:\s*:\s*:\)|\(:\s*:\)|\(:\)|(?::\s*){1,3})?/g;
  let cursor = 0;
  let match = atomPattern.exec(text);

  while (match) {
    if (match.index > cursor) {
      nodes.push(...createLewisInlineNodes(text.slice(cursor, match.index)));
    }

    const prefixPairCount = match[1] ? 1 : 0;
    const suffixPairCount = countLewisPairs(match[3] || "");
    nodes.push(createLewisAtom(match[2], prefixPairCount, suffixPairCount));
    cursor = atomPattern.lastIndex;
    match = atomPattern.exec(text);
  }

  if (cursor < text.length) {
    nodes.push(...createLewisInlineNodes(text.slice(cursor)));
  }

  return nodes;
}

function isDescriptiveLewis(text) {
  return /\b(avec|autour|cycle|groupes|liaisons|représentation|simplifiée|trois)\b/i.test(text);
}

function countLewisPairs(value) {
  if (!value) {
    return 0;
  }
  return (value.match(/:/g) || []).length;
}

function createLewisAtom(symbol, leftPairs, suffixPairs) {
  const atomElement = document.createElement("span");
  atomElement.className = "lewis-atom-shell";

  const pairs = distributeLewisPairs(leftPairs, suffixPairs);
  const top = document.createElement("span");
  top.className = "lewis-pair lewis-pair-top";
  top.textContent = pairs.top ? "••" : "";

  const left = document.createElement("span");
  left.className = "lewis-pair lewis-pair-left";
  left.textContent = pairs.left ? "••" : "";

  const atom = document.createElement("span");
  atom.className = "lewis-atom";
  atom.textContent = symbol;

  const right = document.createElement("span");
  right.className = "lewis-pair lewis-pair-right";
  right.textContent = pairs.right ? "••" : "";

  const bottom = document.createElement("span");
  bottom.className = "lewis-pair lewis-pair-bottom";
  bottom.textContent = pairs.bottom ? "••" : "";

  atomElement.replaceChildren(top, left, atom, right, bottom);
  return atomElement;
}

function distributeLewisPairs(leftPairs, suffixPairs) {
  const pairs = { top: 0, right: 0, bottom: 0, left: leftPairs };
  if (suffixPairs === 1) {
    pairs.top = 1;
  } else if (suffixPairs === 2) {
    pairs.top = 1;
    pairs.bottom = 1;
  } else if (suffixPairs >= 3) {
    pairs.top = 1;
    pairs.right = 1;
    pairs.bottom = 1;
  }
  return pairs;
}

function createLewisInlineNodes(text) {
  const nodes = [];
  const compactText = text.replace(/\s+/g, " ");
  let index = 0;

  while (index < compactText.length) {
    const char = compactText[index];
    const span = document.createElement("span");

    if (/[0-9]/.test(char)) {
      let number = char;
      index += 1;
      while (index < compactText.length && /[0-9]/.test(compactText[index])) {
        number += compactText[index];
        index += 1;
      }
      span.className = "lewis-subscript";
      span.textContent = number;
      nodes.push(span);
      continue;
    }

    if ("=≡–→".includes(char)) {
      span.className = "lewis-link";
    } else {
      span.className = "lewis-text";
    }
    span.textContent = char;
    nodes.push(span);
    index += 1;
  }

  return nodes;
}

function createLewisTextRun(text) {
  const span = document.createElement("span");
  span.className = "lewis-text lewis-text-run";
  span.textContent = text;
  return span;
}

function getClassicLewisText(molecule) {
  return molecule.lewis
    .replaceAll("->", "→")
    .replaceAll("-", "–")
    .replace(/\s*=\s*/g, "=")
    .replace(/\s*–\s*/g, "–")
    .replace(/\s*≡\s*/g, "≡")
    .replace(/\s+/g, " ")
    .trim();
}

function getClassicLewisHint(molecule) {
  const oxygenCount = molecule.atoms.filter((atomData) => atomData.symbol === "O").length;
  const nitrogenCount = molecule.atoms.filter((atomData) => atomData.symbol === "N").length;
  const chlorineCount = molecule.atoms.filter((atomData) => atomData.symbol === "Cl").length;

  if (molecule.familyId === "sugars") {
    return "Chaque O porte deux doublets non liants ; la formule complète est très dense pour un sucre.";
  }
  if (oxygenCount > 0) {
    return "Chaque O porte deux doublets non liants.";
  }
  if (nitrogenCount > 0) {
    return "N porte généralement un doublet non liant.";
  }
  if (chlorineCount > 0) {
    return "Cl porte trois doublets non liants.";
  }
  return "";
}

function handlePolarityChange() {
  polarityMode = polaritySelect.value;
  updateAtomLabels();
  updatePolarityOverlays();
  updatePolarityPanel();
}

function resetCamera() {
  const box = new THREE.Box3().setFromPoints(currentMolecule.atoms.map((atomData) => atomData.position));
  const size = box.getSize(new THREE.Vector3());
  const fitSpan = Math.max(size.y, size.z, size.x / Math.max(camera.aspect, 0.5));
  const verticalFov = THREE.MathUtils.degToRad(camera.fov);
  const fitDistance = fitSpan / (2 * Math.tan(verticalFov / 2));
  const distance = Math.max(currentMolecule.cameraDistance, fitDistance * 2.7 + 3.5);

  camera.position.set(0, 0, distance);
  controls.target.set(0, 0, 0);
  camera.lookAt(controls.target);
  camera.updateProjectionMatrix();
  applyViewOffset();
  controls.update();
}

function resetViewOffset() {
  viewOffset.x = 0;
  viewOffset.y = 0;
  applyViewOffset();
}

function applyViewOffset() {
  const width = Math.max(1, container.clientWidth);
  const height = Math.max(1, container.clientHeight);

  const effectiveX = viewOffset.x + defaultViewOffset.x;
  const effectiveY = viewOffset.y + defaultViewOffset.y;
  const offsetX = effectiveX * width * viewOffsetStrength;
  const offsetY = -effectiveY * height * viewOffsetStrength;
  const transform = `translate3d(${offsetX}px, ${offsetY}px, 0)`;

  renderer.domElement.style.transform = transform;
  labelRenderer.domElement.style.transform = transform;
}

function toggleSpin() {
  autoSpin = !autoSpin;
  spinButton.classList.toggle("active", autoSpin);
  spinButton.setAttribute("aria-pressed", String(autoSpin));
}

function toggleLabels() {
  labelsVisible = !labelsVisible;
  labelButton.classList.toggle("active", labelsVisible);
  labelButton.setAttribute("aria-pressed", String(labelsVisible));
  labelObjects.forEach(({ label }) => {
    label.element.hidden = !labelsVisible;
  });
}

function togglePanMode() {
  panMode = !panMode;
  controls.enabled = !panMode;
  panButton.classList.toggle("active", panMode);
  panButton.setAttribute("aria-pressed", String(panMode));
  container.classList.toggle("pan-mode", panMode);
  if (!panMode) {
    endPanDrag();
  }
}

function handleScenePointerDown(event) {
  if (!panMode || event.button > 0) {
    return;
  }

  panDrag.active = true;
  panDrag.pointerId = event.pointerId;
  panDrag.startX = event.clientX;
  panDrag.startY = event.clientY;
  panDrag.startOffsetX = viewOffset.x;
  panDrag.startOffsetY = viewOffset.y;
  container.setPointerCapture(event.pointerId);
  hideTooltip();
  event.preventDefault();
}

function handleScenePointerEnd(event) {
  if (panDrag.pointerId !== event.pointerId) {
    return;
  }
  endPanDrag();
}

function endPanDrag() {
  panDrag.active = false;
  panDrag.pointerId = null;
}

function updatePanDrag(event) {
  const width = Math.max(1, container.clientWidth * viewOffsetStrength);
  const height = Math.max(1, container.clientHeight * viewOffsetStrength);
  viewOffset.x = THREE.MathUtils.clamp(panDrag.startOffsetX + (event.clientX - panDrag.startX) / width, -1, 1);
  viewOffset.y = THREE.MathUtils.clamp(panDrag.startOffsetY - (event.clientY - panDrag.startY) / height, -1, 1);
  applyViewOffset();
}

function handlePointerMove(event) {
  if (panDrag.active) {
    updatePanDrag(event);
    event.preventDefault();
    return;
  }

  if (panMode) {
    hideTooltip();
    return;
  }

  const rect = renderer.domElement.getBoundingClientRect();
  pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
  pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;

  raycaster.setFromCamera(pointer, camera);
  const [hit] = raycaster.intersectObjects(atomMeshes);
  if (!hit) {
    hideTooltip();
    return;
  }

  const { atomData, index } = hit.object.userData;
  const data = elementData[atomData.symbol];
  tooltip.innerHTML = `<strong>${data.name} (${atomData.symbol})</strong><span>Atome n°${index + 1}, ${data.valence}</span>`;
  tooltip.classList.add("visible");
}

function hideTooltip() {
  tooltip.classList.remove("visible");
}

function resize() {
  const width = Math.max(1, Math.round(container.clientWidth));
  const height = Math.max(1, Math.round(container.clientHeight));
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
  renderer.setSize(width, height, false);
  labelRenderer.setSize(width, height);
  controls.handleResize();
  applyViewOffset();
}

function animate() {
  requestAnimationFrame(animate);
  if (autoSpin) {
    moleculeGroup.rotation.y += 0.004;
  }
  controls.update();
  renderer.render(scene, camera);
  labelRenderer.render(scene, camera);
}

function disposeObject(object) {
  object.traverse((child) => {
    if (child.geometry) {
      child.geometry.dispose();
    }
    if (child.material) {
      child.material.dispose();
    }
    if (child.element) {
      child.element.remove();
    }
  });
}
