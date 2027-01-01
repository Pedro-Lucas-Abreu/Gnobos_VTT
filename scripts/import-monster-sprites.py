"""Copies CC0 monster tiles, one file per bestiary id, into apps/web/public/monsters.

Usage: python3 -I scripts/import-monster-sprites.py <checkout of github.com/crawl/tiles>
Only releases/Nov-2015 is read: the releases leave out the tiles of unclear licence.
Monsters with no fitting tile are left out and keep the plain token. Needs Pillow.
"""
import colorsys, json, pathlib, sys
from PIL import Image

root = pathlib.Path(__file__).resolve().parents[1]
source = pathlib.Path(sys.argv[1]) / "releases" / "Nov-2015"
target = root / "apps/web/public/monsters"
text = (root / "packages/rules/src/data/srd-5.2-monsters.ts").read_text()
ids = [m["id"] for m in json.loads(text[text.index("= [") + 2:text.rindex("];") + 1])]

# tile: bestiary ids that use it
TILES = """
mon/nonliving/air_elemental: air-elemental invisible-stalker
mon/nonliving/earth_elemental: earth-elemental
mon/nonliving/fire_elemental: fire-elemental magmin
mon/nonliving/water_elemental: water-elemental
mon/nonliving/flesh_golem: flesh-golem
mon/nonliving/iron_golem: iron-golem animated-armor
mon/nonliving/electric_golem: shield-guardian
mon/nonliving/toenail_golem: clay-golem
mon/nonliving/crystal_guardian: stone-golem
mon/nonliving/spectral_lbl: animated-flying-sword
mon/nonliving/insubstantial_wisp: will-o-wisp
mon/amorphous/ooze: black-pudding
mon/amorphous/jelly: ochre-jelly
mon/amorphous/azure_jelly: gelatinous-cube
mon/amorphous/death_ooze: gray-ooze
mon/human: commoner guard spy noble pirate scout tough
mon/vault_guard: warrior-infantry
mon/vault_warden: warrior-veteran guard-captain
mon/vault_sentinel: knight
mon/deep_elf_blademaster: gladiator pirate-captain
mon/unique/edmund: bandit
mon/unique/maurice: bandit-captain
mon/unique/grum: berserker tough-boss
mon/unique/eustachio: assassin
mon/deep_elf_mage: mage
mon/deep_elf_sorcerer: archmage
mon/deep_elf_priest: priest-acolyte priest
mon/orc_priest: cultist
mon/orc_high_priest: cultist-fanatic
mon/unique/kirke: druid
mon/dryad: dryad
mon/elf: deva
mon/dwarf: azer-sentinel
mon/goblin: goblin-minion goblin-warrior
mon/unique/ijyb: goblin-boss
mon/hobgoblin: hobgoblin-warrior
mon/gnoll_sergeant: hobgoblin-captain
mon/gnoll: gnoll-warrior
mon/kobold: kobold-warrior
mon/orc: half-dragon
mon/orc_warrior: bugbear-warrior
mon/orc_knight: bugbear-stalker
mon/ogre: ogre oni
mon/ettin: ettin
mon/two_headed_ogre: troll-limb
mon/deep_troll: troll
mon/hill_giant: hill-giant
mon/stone_giant: stone-giant
mon/frost_giant: frost-giant
mon/fire_giant: fire-giant
mon/titan: cloud-giant storm-giant
mon/cyclops: ogre-zombie
mon/harpy: harpy
mon/satyr: satyr
mon/manticore: manticore
mon/hippogriff: hippogriff
mon/griffon: griffon
mon/sphinx: sphinx-of-wonder sphinx-of-lore sphinx-of-valor
mon/faun: centaur-trooper
mon/greater_naga: guardian-naga
mon/naga_mage: spirit-naga
mon/merfolk: merfolk-skirmisher
mon/merfolk_impaler_water: merrow sahuagin-warrior
mon/salamander: salamander
mon/water_nymph: sea-hag
mon/unique/erica: green-hag
mon/unique/margery: night-hag
mon/unique/josephine: medusa
mon/unique/lamia: lamia
mon/unique/polyphemus: minotaur-of-baphomet
mon/demons/balrug: balor
mon/demons/sun_demon: erinyes
mon/demons/red_devil: barbed-devil horned-devil
mon/demons/hell_sentinel: bearded-devil
mon/demons/reaper: bone-devil
mon/demons/soul_eater: chain-devil
mon/demons/ice_devil: ice-devil
mon/demons/brimstone_fiend: pit-fiend
mon/demons/executioner: marilith
mon/demons/hellion: glabrezu
mon/demons/hell_beast: hezrou nalfeshnee
mon/demons/hellwing: vrock gargoyle
mon/demons/crimson_imp: imp
mon/demons/quasit: quasit
mon/demons/iron_imp: homunculus
mon/demons/ufetubus: dretch lemure
mon/demons/blue_devil: succubus incubus
mon/demons/efreet: efreeti
mon/demons/blizzard_demon: djinni ice-mephit
mon/demons/smoke_demon: steam-mephit
mon/demons/orange_demon: magma-mephit
mon/demons/white_imp: dust-mephit
mon/demons/rakshasa: rakshasa
mon/holy/angel: planetar
mon/holy/seraph: solar
mon/holy/apis: gorgon
mon/holy/daeva: couatl
mon/undead/ghost: ghost
mon/undead/ghoul: ghoul
mon/undead/necrophage: ghast zombie
mon/undead/lich: lich
mon/undead/ancient_lich: mummy-lord
mon/undead/bog_body: mummy
mon/undead/wight: wight
mon/undead/shadow_wraith: wraith
mon/undead/shadow: shadow
mon/undead/phantom: specter
mon/undead/skeletal_warrior: skeleton
mon/undead/skeletons/skeleton_quadruped_large: warhorse-skeleton
mon/undead/skeletons/skeleton_humanoid_large: minotaur-skeleton
mon/undead/vampire: vampire-vampire
mon/undead/vampire_mage: vampire-spawn
mon/undead/vampire_knight: vampire-familiar
mon/animals/bat: bat vampire-bat stirge
mon/vault/megabat: giant-bat
mon/vault/microbat: swarm-of-bats
mon/nonliving/twister1: vampire-mist
mon/animals/black_bear: black-bear brown-bear werebear-bear
mon/animals/polar_bear: polar-bear
mon/animals/wolf: wolf dire-wolf werewolf-wolf worg
mon/animals/ice_beast: winter-wolf
mon/animals/hound: mastiff blink-dog
mon/animals/hell_hound: hell-hound death-dog nightmare
mon/animals/jackal: jackal hyena giant-hyena
mon/animals/hog: boar giant-boar wereboar-boar
mon/animals/elephant: elephant
mon/animals/elephant_dire: mammoth
mon/animals/sheep: goat giant-goat
mon/animals/death_yak: rhinoceros
mon/animals/yak: camel
mon/animals/ball_python: constrictor-snake
mon/animals/anaconda: giant-constrictor-snake
mon/animals/adder: venomous-snake
mon/animals/black_mamba: giant-venomous-snake swarm-of-venomous-snakes
mon/animals/shock_serpent: flying-snake
mon/animals/iguana: lizard giant-lizard
mon/animals/alligator_snapping_turtle: giant-crocodile crocodile archelon
mon/animals/giant_frog: frog giant-frog
mon/animals/spiny_frog: giant-toad
mon/animals/fire_crab: crab giant-crab
mon/animals/scorpion: scorpion
mon/animals/emperor_scorpion: giant-scorpion
mon/animals/spider: spider
mon/animals/orb_spider: giant-spider
mon/animals/wolf_spider: giant-wolf-spider
mon/animals/trapdoor_spider: phase-spider ettercap
mon/animals/jumping_spider: darkmantle
mon/animals/boulder_beetle: ankheg
mon/animals/giant_cockroach: rust-monster swarm-of-insects
mon/animals/red_wasp: giant-wasp
mon/animals/fire_bat: giant-fire-beetle
mon/animals/quokka: rat giant-rat weasel giant-weasel badger giant-badger baboon wererat-rat
mon/animals/worker_ant: swarm-of-rats
mon/animals/worm: purple-worm
mon/animals/basilisk: basilisk cockatrice
mon/animals/catoblepas: bulette
UNUSED/monsters/raven: raven swarm-of-ravens hawk blood-hawk
UNUSED/monsters/phoenix: eagle giant-eagle
UNUSED/monsters/war_dog: panther
UNUSED/monsters/giant_goldfish: piranha swarm-of-piranhas
mon/aquatic/shark: reef-shark hunter-shark giant-shark killer-whale
mon/aquatic/kraken_head: kraken giant-octopus
mon/aquatic/lava_snake: behir
mon/aquatic/swamp_worm: remorhaz
mon/dragons/hydra5: hydra
mon/dragons/wyvern: wyvern pteranodon
mon/dragons/swamp_dragon: dragon-turtle
mon/dragons/golden_dragon: pseudodragon
mon/fungi_plants/treant: treant awakened-tree
mon/fungi_plants/bush2: awakened-shrub
mon/fungi_plants/deathcap: violet-fungus
mon/fungi_plants/wandering_mushroom: shrieker-fungus
mon/fungi_plants/thorn_hunter: shambling-mound
mon/abyss/wretched_star: gibbering-mouther
mon/abyss/lurking_horror: otyugh
mon/abyss/tentacled_starspawn: chuul aboleth
mon/aberr/unseen_horror: cloaker
mon/abyss/worldbinder: grick roper
mon/vault/moon_troll: xorn grimlock
mon/spriggan/spriggan: sprite
"""

HUES = {"red": 0.0, "blue": 0.6, "green": 0.33, "white": None, "black": None, "gold": 0.13, "silver": None, "brass": 0.09, "bronze": 0.07, "copper": 0.04}
AGES = {"wyrmling": 24, "young": 28, "adult": 32, "ancient": 32}

def tint(image, colour):
    out = image.copy()
    pixels = out.load()
    for y in range(out.height):
        for x in range(out.width):
            r, g, b, a = pixels[x, y]
            if not a: continue
            h, l, s = colorsys.rgb_to_hls(r / 255, g / 255, b / 255)
            if colour == "white": l, s = min(1, l * 0.6 + 0.4), 0.08
            elif colour == "black": l, s = l * 0.45, 0.1
            elif colour == "silver": l, s = min(1, l * 0.9 + 0.1), 0.12
            else:
                h = HUES[colour]
                if colour == "bronze": l *= 0.75
                if colour in ("brass", "bronze", "copper"): s *= 0.65
            pixels[x, y] = tuple(round(v * 255) for v in colorsys.hls_to_rgb(h, l, s)) + (a,)
    return out

chosen = {}
for line in TILES.strip().splitlines():
    tile, _, names = line.partition(":")
    for name in names.split():
        if name not in ids: sys.exit(f"unknown monster {name}")
        if name in chosen: sys.exit(f"{name} listed twice")
        chosen[name] = Image.open(source / f"{tile}.png").convert("RGBA")

dragon = Image.open(source / "mon/dragons/golden_dragon.png").convert("RGBA")
for name in ids:
    parts = name.split("-")
    if "dragon" in parts:
        colour = next((p for p in parts if p in HUES), None)
        if not colour: continue
        size = AGES[next(p for p in parts if p in AGES)]
        art = tint(dragon, colour).resize((size, size), Image.NEAREST)
        chosen[name] = Image.new("RGBA", (32, 32))
        chosen[name].paste(art, ((32 - size) // 2, 32 - size))

# Lycanthropes in their other shapes.
for kind, tile in {"bear": "mon/animals/black_bear", "boar": "mon/animals/hog", "rat": "mon/animals/hell_hog", "tiger": None, "wolf": "mon/animals/wolf"}.items():
    for shape, source_tile in (("human", "mon/human"), ("hybrid", "mon/gnoll_sergeant")):
        name = f"were{kind}-{shape}"
        if name in ids: chosen.setdefault(name, Image.open(source / f"{source_tile}.png").convert("RGBA"))

target.mkdir(parents=True, exist_ok=True)
for old in target.glob("*.png"): old.unlink()
for name, image in chosen.items(): image.save(target / f"{name}.png", optimize=True)
(target / "CREDITS.txt").write_text(
    "Monster tiles from Dungeon Crawl Stone Soup, released as CC0 1.0.\n"
    "https://github.com/crawl/tiles (releases/Nov-2015); artists listed in its ARTISTS.md.\n"
    "Dragon tiles were recoloured and resized from golden_dragon.\n")
print(len(chosen), "of", len(ids))
print("without a tile:", " ".join(i for i in ids if i not in chosen))
