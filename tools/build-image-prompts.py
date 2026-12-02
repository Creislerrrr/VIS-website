#!/usr/bin/env python3
"""
build-image-prompts.py — writes IMAGE-PROMPTS.md (and tools/image-prompts.json) with one image-generation prompt per
photo of the industries guide: every industry, every "what to measure" type and every application of
backend/data/industries.json.

    python3 tools/build-image-prompts.py

The scene of each photo is described below (SCENES); the shared style (STYLE, NEGATIVE) is added to every prompt, so
all pictures look like one photo shoot. A new industry or application without a scene is reported, and gets a
generic prompt built from its texts until a scene is written here.
Save each generated picture under the file name given in the document; the website shows it right away
(GET /api/photos lists the files, no restart needed).
"""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
INDUSTRIES = json.loads((ROOT / 'backend' / 'data' / 'industries.json').read_text())['industries']

STYLE = (
    "Photorealistic documentary industrial photography, shot on a full-frame DSLR with a 35 mm lens, natural daylight "
    "or realistic plant lighting, sharp focus on the equipment, shallow depth of field in the background, true-to-life "
    "colours with a clean, slightly warm neutral grade, subtle safety-orange accents (pipe markings, valve handwheels, "
    "PPE) that fit a brand colour of #DF6C1F, modern well-maintained plant in Azerbaijan / the Caspian region, "
    "industrial instruments and pipework shown realistically and correctly (flanges, bolts, cable glands, transmitter "
    "housings with small displays), no readable text, no brand names or logos on any equipment, people only as workers "
    "in full PPE (hard hat, safety glasses, coveralls) seen from the side or from behind and never looking at the camera, "
    "wide landscape composition with free space around the subject, 16:10 aspect ratio, high detail, editorial quality."
)
NEGATIVE = (
    "text, letters, numbers on displays, watermark, signature, logo, brand name, company name, cartoon, illustration, "
    "3D render, CGI look, sci-fi, futuristic, neon, oversaturated, HDR halo, blurry, low resolution, distorted pipes, "
    "melted or impossible equipment, extra limbs, deformed hands, faces looking at the camera, selfie, messy collage, "
    "frame, border"
)

# ---------- Scenes ----------
# Industry photos: the overall picture of the plant (used on cards and as the banner of the industry page).
INDUSTRY_SCENES = {
    'oil-gas': "An offshore oil and gas production platform in the Caspian Sea at golden hour, seen from a supply "
               "vessel: modules with pipework, a flare boom with a small flame, cranes, calm sea; on the left in the "
               "foreground a section of yellow-painted pipework with a pressure transmitter and a gauge.",
    'refining': "A large oil refinery at dusk: tall distillation columns, a furnace stack, pipe racks with many "
                "insulated lines and steel stairs, warm work lights starting to glow, a clear sky with a soft gradient.",
    'gas-processing': "A gas processing plant with an LNG-style storage tank: silver insulated tanks, cryogenic "
                      "pipework with light frost on some lines, compressor building, clean gravel roads, clear "
                      "morning light.",
    'chemical': "A modern chemical plant: stainless-steel reactors on a steel structure, colour-coded pipework, "
                "storage tanks in a bunded area, a worker in coveralls and hard hat walking along a platform, "
                "overcast soft light.",
    'power': "A combined-cycle gas power plant: heat-recovery steam generator, tall exhaust stack, turbine hall, "
             "high-voltage switchyard in the foreground, light steam plume against a blue sky.",
    'energy-transition': "A green hydrogen plant next to a solar park and wind turbines: white containerised "
                         "electrolysers, hydrogen storage tubes, stainless pipework, bright clear sky, clean and modern.",
    'water': "A municipal water treatment plant from above at a low angle: round clarifiers and rectangular aeration "
             "basins with moving water, walkways with handrails, blue sky reflected in the water.",
    'food': "A clean dairy / beverage production hall: polished stainless-steel tanks, hygienic piping with "
            "clamp connections, white walls and epoxy floor, a worker in white coat and hair net checking a panel.",
    'life-sciences': "A pharmaceutical clean room: stainless-steel bioreactors and process skids, purified water "
                     "piping, an operator in a full clean-room suit seen from behind, bright even lighting.",
    'mining': "An ore processing plant at an open-pit mine: conveyor belts, a large grinding mill building, a "
              "thickener tank, dusty but clear air, mountain landscape in the background, late afternoon light.",
    'pulp-paper': "A paper mill: the dry end of a large paper machine with a jumbo paper roll, steam hoods, "
                  "rollers, warm industrial lighting, a worker in PPE in the distance.",
    'marine': "A modern tanker ship at a port terminal in the Caspian Sea during bunkering: loading arms and hoses, "
              "a bunker barge alongside, calm water, morning light.",
    'utilities': "A plant utility building: a steam boiler, insulated steam headers with flow meters, compressed-air "
                 "receivers and compressors, neatly arranged and painted pipework, clean concrete floor.",
}

# "What to measure" photos (step 2 of the guide): what the visitor wants to know, shown with a typical instrument.
KIND_SCENES = {
    'flow': "Close-up of a flowmeter installed in a horizontal stainless-steel pipe between two flanges, transmitter "
            "housing with a small display on top, liquid flowing through the pipe suggested by a transparent sight "
            "glass section nearby, pipe rack background softly blurred.",
    'level': "A storage tank with a radar level transmitter mounted on a nozzle on the tank roof, seen from the roof "
             "walkway, the tank edge and handrail in view, wide sky, a second tank in the background.",
    'pressure': "Close-up of a pressure transmitter and a dial pressure gauge mounted on a pipe with an instrument "
                "valve manifold, impulse tubing, bolted flange, shallow depth of field.",
    'temperature': "Close-up of a temperature sensor head with a thermowell screwed into an insulated hot pipe, "
                   "aluminium insulation cladding, light heat haze, warm tones.",
    'analysis': "A process analyser shelter: liquid analysis panel with pH / conductivity sensors in flow cells, "
                "sample tubing, a gas detector on the wall, clean and organised.",
    'other': "An instrument and control room: paperless recorders and process displays in a control cabinet, "
             "operator workstation with screens showing trend curves (no readable text), calm lighting.",
}

# Application photos (step 3 of the guide, application cards): the concrete measuring point.
APPLICATION_SCENES = {
    # Oil & Gas
    'wellhead': "A land oil wellhead (Christmas tree) with red valves, a pressure transmitter and a temperature "
                "transmitter on the flowline, a small solar-powered wireless gateway on a pole, desert landscape near "
                "Baku.",
    'separator-level': "A horizontal three-phase production separator on a skid, with an external level chamber "
                       "(bypass) on the side and a level transmitter on top of it, pipework and valves.",
    'allocation': "A well test / allocation metering skid: a Coriolis mass flowmeter (U-shaped tubes inside a "
                  "compact housing) in a pipe loop with block valves, on an offshore deck.",
    'gas-metering': "A natural gas fiscal metering station: two parallel large-diameter meter runs with ultrasonic "
                    "flowmeters, flow conditioners, pressure and temperature transmitters, a small analyser house "
                    "next to it.",
    'tank-gauging': "A large floating-roof crude oil storage tank farm, close-up of the tank top with a radar tank "
                    "gauge on a still pipe and a separate high-level switch, other tanks in the background.",
    'fire-gas': "A fixed gas detector mounted on a steel column next to a compressor package on an offshore "
                "platform, with a beacon and sounder, yellow safety markings.",
    # Refining
    'column-dp': "The lower part of a tall distillation column with a differential pressure transmitter connected "
                 "by capillaries to two diaphragm seals on the column, ladders and platforms.",
    'furnace': "A refinery fired heater (furnace) with burners visible through an inspection window glowing orange, "
               "thermocouple heads on the furnace wall, a flue gas analyser probe at the stack.",
    'hot-level': "The bottom of a refinery column with insulated pipework and a guided-wave radar level "
                 "transmitter on a stilling chamber, heat-resistant insulation cladding.",
    'blending': "A product blending and truck loading area: loading arms over a tanker truck, Coriolis flowmeters "
                "in the loading lines, canopy roof, evening work lights.",
    'steam-flow': "An insulated steam line on a pipe rack with a vortex flowmeter installed between flanges, "
                  "a small wisp of steam from a nearby trap, aluminium cladding.",
    # Gas processing & LNG
    'amine': "An amine gas sweetening unit: tall absorber column, amine pumps with flowmeters on their discharge "
             "lines, level transmitter on the column, clean plant layout.",
    'compressor': "A gas compressor package in a compressor building: large compressor with suction and discharge "
                  "piping, pressure and temperature transmitters, filter with differential pressure gauge.",
    'lng-tank': "The roof of a large LNG full-containment tank with level gauges and many cryogenic nozzles, frosted "
                "pipework, clear cold morning.",
    'station': "A city gate gas metering and pressure regulating station inside a fenced compound: yellow gas "
               "pipes, regulators, meter run with flowmeter, small odorant tank.",
    # Chemical
    'dosing': "A chemical dosing skid: stainless-steel pipework with compact Coriolis flowmeters and control "
              "valves feeding a reactor, labels without readable text, clean plant floor.",
    'reactor': "The top of a stainless-steel chemical reactor with an agitator motor, a radar level transmitter, a "
               "pressure transmitter and multiple nozzles, steel platform with handrails.",
    'acid-storage': "Plastic and lined steel storage tanks for acids and caustic in a bunded concrete area, radar "
                    "level transmitters on the tank tops, safety shower in the corner.",
    'ammonia': "An ammonia / urea plant high-pressure section: thick-walled pipework, orifice flow element with "
               "DP transmitter and diaphragm seals, insulated lines, large plant structure.",
    'neutralisation': "An effluent neutralisation tank with pH sensors in retractable holders, dosing lines for "
                      "acid and caustic, a transmitter on a rail, outdoor setting.",
    # Power
    'drum-level': "The steam drum of a power plant boiler on the top floor of the boiler house: large cylindrical "
                  "drum, a guided-wave radar level transmitter on a bypass chamber, sight glass, insulated pipes.",
    'feedwater': "Boiler feedwater pumps and high-pressure feedwater piping in a power plant with a flow element "
                 "and DP transmitter, polished concrete floor, industrial lighting.",
    'swas': "A steam and water analysis (SWAS) panel: stainless sample coolers, flow cells with conductivity, pH and "
            "oxygen sensors, small analyser transmitters, very tidy panel.",
    'cems': "A continuous emission monitoring system at a power plant stack: analyser cabinet in a small shelter "
            "and a probe mounted on the stack platform, blue sky.",
    'turbine': "A steam turbine and generator in a turbine hall, lubricating oil lines with temperature sensors and "
               "transmitters in the foreground, clean and bright hall.",
    # Hydrogen & energy transition
    'electrolyser': "Inside a green hydrogen electrolyser hall: stacks of electrolyser modules, stainless gas "
                    "pipework with flowmeters and gas analysers, bright modern lighting.",
    'h2-pressure': "A hydrogen storage and refuelling installation: high-pressure tube bundles and compact "
                   "pressure transmitters on stainless tubing, a hydrogen dispenser in the background.",
    'ccus': "A carbon capture plant: tall absorber column, compressors and a pipeline with a Coriolis flowmeter "
            "and pressure transmitter, industrial site at dusk.",
    'biogas': "A biogas plant with green dome-roofed digesters, a gas pipe with a thermal mass flowmeter, a gas "
              "analyser cabinet, rural landscape.",
    # Water & wastewater
    'network-flow': "An underground water network valve chamber with a large electromagnetic flowmeter in a blue "
                    "water main, ladder, concrete walls, clean and dry.",
    'aeration': "An activated-sludge aeration basin with bubbles on the surface, a dissolved oxygen sensor on a "
                "handrail-mounted holder dipping into the water, walkway along the basin.",
    'pump-station': "A wastewater pumping station wet well seen from above with a radar level sensor on a bracket "
                    "above the water, pump guide rails, a control cabinet next to the hatch.",
    'drinking-quality': "A drinking water analysis panel in a treatment plant: chlorine, turbidity and pH sensors in "
                        "flow cells with clear tubing, a transmitter display, white tiled wall.",
    'desalination': "A reverse-osmosis desalination plant: rows of white pressure vessels on racks, high-pressure "
                    "pipework with pressure transmitters and conductivity sensors.",
    'sampling': "An automatic stationary water sampler cabinet next to the outlet channel of a treatment plant, "
                "sample hose going into the flowing water.",
    # Food & beverage
    'milk-reception': "A milk tanker unloading at a dairy reception bay: stainless hose connected to hygienic "
                      "piping with an electromagnetic flowmeter, white tiled walls.",
    'cip': "A clean-in-place (CIP) station in a food plant: stainless tanks for detergent, hygienic pipework with "
           "conductivity sensors, flowmeters and temperature sensors, polished steel.",
    'process-tank': "A row of stainless-steel process tanks in a beverage plant with hygienic level transmitters "
                    "and point level switches on the tank walls, clean epoxy floor.",
    'pasteuriser': "A plate heat exchanger pasteuriser with hygienic temperature sensors on the holding tube, "
                   "stainless piping, control panel in the background.",
    'brix': "A syrup blending skid in a soft-drink plant: Coriolis meter measuring density in a stainless line, "
            "hygienic valves, bright clean room.",
    # Life sciences
    'wfi': "A purified water / water-for-injection loop: orbital-welded stainless pipework with conductivity "
           "sensors, sanitary flowmeter and temperature sensor, clean technical area.",
    'bioreactor': "A stainless-steel bioreactor in a biotech suite with pH and dissolved oxygen sensors in side "
                  "ports, a pressure transmitter on top, an operator in clean-room suit seen from behind.",
    'media-prep': "A media and buffer preparation room: stainless mixing vessels on load cells, small sanitary "
                  "Coriolis flowmeters in the transfer lines.",
    'sterilisation': "A steam sterilisation (SIP) setup: clean steam piping with sanitary temperature and pressure "
                     "transmitters next to a process vessel, condensation on a nearby window.",
    # Mining, minerals & metals
    'slurry-flow': "A large slurry pipeline in a mineral processing plant with a rubber-lined electromagnetic "
                   "flowmeter and a density gauge clamped on the pipe, grey slurry splashes on the floor.",
    'thickener': "A large tailings thickener tank seen from the bridge: rotating rake bridge, clear water at the "
                 "overflow, a radar level sensor mounted on the bridge.",
    'silo': "Tall concrete cement silos with a radar level transmitter on the silo roof, dust in the air, conveyor "
            "galleries connecting the silos.",
    'kiln': "A rotating cement kiln with a glowing burning zone, thermocouples and a gas analyser probe at the kiln "
            "inlet, heat haze.",
    # Pulp & paper
    'stock-flow': "Stock preparation area of a paper mill: pipes with pulp suspension, electromagnetic flowmeters "
                  "and control valves, wet floor, industrial lighting.",
    'chest-level': "A large pulp stock chest (tower) with an agitator motor and a level transmitter near the bottom, "
                   "pipework around it.",
    'recovery-boiler': "A recovery boiler house: black liquor lines with flowmeters, the boiler wall with level "
                       "instruments on the drum, hot and dusty atmosphere.",
    # Marine
    'bunkering': "Fuel bunkering on a ship deck: a hose from a bunker barge connected to the ship's manifold with "
                 "a Coriolis mass flowmeter skid, crew in PPE seen from behind.",
    'cargo-tanks': "The deck of a product tanker with radar level gauges on the cargo tank tops, pipelines and "
                   "manifold, calm sea.",
    'engine': "A ship's engine room: large diesel engine, lubricating oil and fuel lines with pressure transmitters "
              "and temperature sensors, metal gratings, warm lighting.",
    # Utilities & energy management
    'steam-metering': "Insulated steam distribution header with branch lines, each with a vortex flowmeter, "
                      "pressure transmitter and temperature sensor, plant utility building.",
    'compressed-air': "A compressed air room: screw compressors, air receiver tank, distribution pipe with a "
                      "thermal mass flowmeter, blue painted pipework.",
    'cooling-water': "Cooling water pipework next to a cooling tower with a clamp-on ultrasonic flowmeter mounted "
                     "on a large pipe and temperature sensors, outdoor.",
    'recorders': "A control cabinet with paperless recorders and an energy manager on the front door, cables "
                 "neatly routed inside, technician in PPE checking it.",
}

# ---------- Output ----------
KIND_NAMES = {
    'flow': 'How much flows through a pipe', 'level': 'How full a tank or silo is', 'pressure': 'Pressure',
    'temperature': 'How hot or cold it is', 'analysis': 'Quality or composition', 'other': 'Recording and reporting',
}


def prompt(scene):
    return f"{scene} {STYLE}"


def generic(text):
    return f"Industrial scene: {text}"


entries = []  # (section, title, file, prompt)
missing = []
for ind in INDUSTRIES:
    scene = INDUSTRY_SCENES.get(ind['id'])
    if not scene:
        missing.append(f"industry {ind['id']}")
        scene = generic(f"{ind['name']}: {ind['text']}")
    entries.append(('Industries', ind['name'], f"frontend/images/industries/{ind['id']}.jpg", prompt(scene)))
for kind, name in KIND_NAMES.items():
    entries.append(('What to measure', name, f"frontend/images/guide/{kind}.jpg", prompt(KIND_SCENES[kind])))
for ind in INDUSTRIES:
    for app in ind['applications']:
        scene = APPLICATION_SCENES.get(app['id'])
        if not scene:
            missing.append(f"application {app['id']}")
            scene = generic(f"{app['name']}: {app['text']}")
        entries.append((f"Applications – {ind['name']}", app['name'], f"frontend/images/applications/{app['id']}.jpg",
                        prompt(scene)))

md = ["# Image prompts for the industries guide", "",
      "Photos for every choice of the industries guide (and the industry cards, industry pages and Applicator).",
      f"{len(entries)} pictures. Generated by `python3 tools/build-image-prompts.py` from `backend/data/industries.json`;",
      "do not edit this file by hand, edit the scenes in the script and run it again.", "",
      "## How to use", "",
      "1. Generate each picture with the prompt below (Midjourney, DALL·E, Flux, Stable Diffusion, Ideogram …).",
      "   Landscape **16:10**, at least **1600 × 1000 px** (Midjourney: add `--ar 16:10 --style raw`).",
      "   If your tool has a negative prompt field, paste the negative prompt below into it.",
      "2. Save it as **JPG** (or PNG / WebP) under the exact file name shown, e.g. `frontend/images/applications/wellhead.jpg`.",
      "   Aim for 150–350 KB per picture (export at quality ~80).",
      "3. Reload the page: the photo appears at once, no restart needed. Pictures you have not made yet keep the icon.",
      "4. For one consistent look, generate the industries first and use your favourite one as a style reference",
      "   (Midjourney `--sref`, or an image prompt) for all others.", "",
      "Check every picture before using it: correct-looking equipment, no text, no logos, no strange hands or pipes.", "",
      "## Shared style (already included in every prompt)", "", "```text", STYLE, "```", "",
      "## Negative prompt", "", "```text", NEGATIVE, "```", ""]
# Pictures that already exist (real photos from Wikimedia Commons, see images/photo-credits.json) go last.
missing_files = [e for e in entries if not (ROOT / e[2]).exists()]
existing = [e for e in entries if (ROOT / e[2]).exists()]
md += [f"# Still needed: {len(missing_files)} pictures", "",
       "No free real photo was found for these. Generate them with the prompts below.", ""]
section = None
for sec, title, file, text in missing_files:
    if sec != section:
        section = sec
        md += [f"## {sec}", ""]
    md += [f"### {title}", "", f"File: `{file}`", "", "```text", text, "```", ""]
md += [f"# Already have a real photo: {len(existing)} pictures", "",
       "These use real photos from Wikimedia Commons (credits on /photo-credits). Use a prompt only to replace one;",
       "then also remove its entry from `frontend/images/photo-credits.json`.", ""]
section = None
for sec, title, file, text in existing:
    if sec != section:
        section = sec
        md += [f"## {sec}", ""]
    md += [f"### {title}", "", f"File: `{file}`", "", "```text", text, "```", ""]
(ROOT / 'IMAGE-PROMPTS.md').write_text('\n'.join(md))
(ROOT / 'tools' / 'image-prompts.json').write_text(json.dumps(
    [{'file': file, 'title': title, 'prompt': text, 'negative': NEGATIVE} for _, title, file, text in missing_files],
    ensure_ascii=False, indent=1) + '\n')
print(f"{len(entries)} prompts written to IMAGE-PROMPTS.md and tools/image-prompts.json "
      f"({len(missing_files)} still needed, {len(existing)} have a photo)")
if missing:
    print("No scene yet (generic prompt used):", ', '.join(missing))
