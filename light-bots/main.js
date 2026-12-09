// Light Bots - main process part.
// Before each career match, every bot car's toml is copied into this addon's run folder with one change: its
// run_command starts lite.py, which starts the bot's own command and sits between it and RLBot, thinning out ball
// predictions and stale game states so a slow PC doesn't fall behind. The game's files and its generated tomls
// are left as they are. Settings live in the save (hub.data).
const fs = require("fs");
const path = require("path");

const ID = "light-bots";
const DEFAULTS = { predictions: 30 };
const CHOICES = { predictions: [30, 60, 0] };          // 0: all of them (up to 120 a second)
const LOG_MAX = 400 * 1024;

module.exports = function (hub) {
  function settings(state) {
    const d = (state && hub.data(state)) || {};
    const s = Object.assign({}, DEFAULTS, d.settings || {});
    for (const k of Object.keys(CHOICES)) if (!CHOICES[k].includes(s[k])) s[k] = DEFAULTS[k];
    return s;
  }

  hub.action("save", (payload, state) => {
    if (!state) return { saved: false };
    const key = payload && payload.key;
    if (!Object.prototype.hasOwnProperty.call(CHOICES, key) || !CHOICES[key].includes(payload.value)) return { saved: false };
    const d = hub.data(state);
    d.settings = Object.assign(settings(state), { [key]: payload.value });
    return { saved: true };
  });

  hub.onSnapshot((snap, state) => {
    snap.lightBots = Object.assign(settings(state), { log: logFile() });
  });

  // ---- where the generated files go ----
  function runDir() {
    let base = null;
    try { base = path.join(hub.electron.app.getPath("userData"), "rlbot", "light-bots"); } catch (e) { base = null; }
    return base || path.join(hub.dir, "run");
  }
  function logFile() { return path.join(runDir(), "light-bots.log"); }

  function pythonExe() {
    const machine = hub.get("main", "machine");
    const exe = machine && machine.python && machine.python.exe;
    if (!exe || !fs.existsSync(exe)) throw new Error("the game's Python was not found");
    return exe;
  }

  // The same way the game starts its own Python scripts from a toml: from the Python folder, the arguments in
  // base64, so no path needs quoting.
  function pythonCommand(exe, argv) {
    const code = [
      "import base64,json,os,runpy,sys",
      "sys.argv=json.loads(base64.b64decode('" + Buffer.from(JSON.stringify(argv)).toString("base64") + "'))",
      "sys.path.insert(0,os.path.dirname(sys.argv[0]))",
      "runpy.run_path(sys.argv[0],run_name=\"__main__\")",
    ].join("\n");
    return {
      rootDir: path.dirname(exe),
      command: ".\\python.exe -c \"import base64;exec(base64.b64decode('" + Buffer.from(code).toString("base64") + "'))\"",
    };
  }

  // A toml string value: "..." (JSON escapes, as the game writes them) or '...'.
  function tomlValue(text, key) {
    const m = text.match(new RegExp("^\\s*" + key + "\\s*=\\s*(?:'([^']*)'|\"((?:[^\"\\\\]|\\\\.)*)\")\\s*$", "m"));
    if (!m) return null;
    return m[1] != null ? m[1] : JSON.parse("\"" + m[2] + "\"");
  }
  function tomlSet(text, key, value) {
    const re = new RegExp("^(\\s*" + key + "\\s*=\\s*).*$", "m");
    const line = key + " = " + JSON.stringify(value);
    return re.test(text) ? text.replace(re, line) : text.replace(/^\[settings\]\s*$/m, "[settings]\n" + line);
  }

  // Windows paths, whichever platform reads them.
  const isAbs = (p) => path.isAbsolute(p) || /^[A-Za-z]:[\\/]/.test(p);
  const resolveFrom = (dir, p) => (isAbs(p) ? p : path.resolve(dir, p));

  function trimLog(file) {
    try {
      const st = fs.statSync(file);
      if (st.size > LOG_MAX) {
        const keep = fs.readFileSync(file, "utf8").slice(-Math.floor(LOG_MAX / 2));
        fs.writeFileSync(file, keep.slice(keep.indexOf("\n") + 1), "utf8");
      }
    } catch (e) { /* no log yet */ }
  }

  // CPU threads and memory as the match starts - for reading the per-bot numbers.
  function pcLine() {
    const os = require("os");
    const gb = (b) => (b / 1073741824).toFixed(1).replace(/\.0$/, "");
    return "PC: " + os.cpus().length + " CPU threads, " + gb(os.totalmem()) + " GB RAM (" + gb(os.freemem()) + " GB free)";
  }

  function carLabel(car, i) {
    const side = Number(car.team) === 1 ? "Orange" : "Blue";
    return side + " " + (car.name || "bot " + (i + 1));
  }

  // The spec with each bot car pointed at its lightened toml. Anything that can't be done leaves that car as it was.
  function teamSpec(spec, state) {
    if (!spec || !Array.isArray(spec.cars) || spec.freeplay || (Array.isArray(spec.scripts) && spec.scripts.length)) return spec;
    const s = settings(state);
    const dir = runDir();
    fs.mkdirSync(dir, { recursive: true });
    for (const f of fs.readdirSync(dir)) {
      if (/^car-\d+\.(bot\.toml|json)$/.test(f)) try { fs.unlinkSync(path.join(dir, f)); } catch (e) { /* in use */ }
    }
    const log = logFile();
    trimLog(log);
    const humans = spec.cars.filter((c) => String(c.type || "").toLowerCase() === "human");
    const exe = pythonExe();
    const script = path.join(hub.dir, "lite.py");
    if (!fs.existsSync(script)) throw new Error("lite.py is missing from the addon folder");
    fs.appendFileSync(log, "\n=== " + new Date().toISOString().replace("T", " ").slice(0, 19) + " - match with " +
      spec.cars.length + " cars, ball predictions " + (s.predictions || "all") + " a second" +
      (humans.length ? "" : ", no human") + " ===\n" + pcLine() + "\n", "utf8");
    let done = 0;
    const cars = spec.cars.map((car, i) => {
      if (String(car.type || "rlbot").toLowerCase() !== "rlbot" || !car.botToml) return car;
      try {
        const original = fs.readFileSync(car.botToml, "utf8");
        const run = tomlValue(original, "run_command");
        const rootRaw = tomlValue(original, "root_dir");
        if (!run) throw new Error("no run_command");
        const tomlDir = path.dirname(car.botToml);
        const root = rootRaw ? resolveFrom(tomlDir, rootRaw) : tomlDir;
        const cfgFile = path.join(dir, "car-" + i + ".json");
        fs.writeFileSync(cfgFile, JSON.stringify({
          cmd: run, cwd: root, label: carLabel(car, i), team: Number(car.team) || 0, name: car.name || null,
          predictions: s.predictions, log,
        }, null, 1), "utf8");
        const launch = pythonCommand(exe, [script, cfgFile]);
        let toml = "# GENERATED by Light Bots from " + car.botToml.replace(/\\/g, "/") + " - rewritten every match.\n" + original;
        toml = tomlSet(toml, "root_dir", launch.rootDir.replace(/\\/g, "/"));
        toml = tomlSet(toml, "run_command", launch.command);
        // A loadout file given relative to the original toml still has to be found from here.
        const loadout = tomlValue(original, "loadout_file");
        if (loadout && !isAbs(loadout)) toml = tomlSet(toml, "loadout_file", path.resolve(tomlDir, loadout).replace(/\\/g, "/"));
        const tomlFile = path.join(dir, "car-" + i + ".bot.toml");
        fs.writeFileSync(tomlFile, toml, "utf8");
        done++;
        return Object.assign({}, car, { botToml: tomlFile });
      } catch (e) {
        hub.log("car " + i + " (" + (car.name || "?") + ") left as it was: " + e.message);
        return car;
      }
    });
    hub.log(done + " bot" + (done === 1 ? "" : "s") + " lightened (ball predictions " + (s.predictions || "all") +
      " a second); log: " + log);
    return Object.assign({}, spec, { cars });
  }

  // The game hands launchBotMatch the path of its rlbot_match.json. The lightened version is written next to the
  // generated tomls and launched in its place; the game's own file is left as it is.
  function teamFile(spec, state) {
    if (typeof spec !== "string") return teamSpec(spec, state);   // a spec object, in case a version passes one
    const game = JSON.parse(fs.readFileSync(spec, "utf8").replace(/^\uFEFF/, ""));
    const mine = teamSpec(game, state);
    if (mine === game) return spec;
    const file = path.join(runDir(), "rlbot_match.json");
    fs.writeFileSync(file, JSON.stringify(mine, null, 1), "utf8");
    return file;
  }

  // Set directly, not with hub.replace: replace decides "is this save's addon on?" from the function's arguments,
  // and launchBotMatch gets only the match spec, so it would go by the new-career picker's choice (which keeps
  // its own list after the main menu) instead of the loaded save. The check below asks about the loaded save.
  const original = hub.get("main", "launchBotMatch");
  if (typeof original !== "function") throw new Error("launchBotMatch was not found in this game version");
  const wrapped = function (spec) {
    let next = spec;
    try {
      const state = hub.state();
      const listed = !!(state && state.hubPlus && Array.isArray(state.hubPlus.on) && state.hubPlus.on.includes(ID));
      const on = !!state && (hub.isOn(state) || listed);
      if (on) next = teamFile(spec, state);
    } catch (e) {
      hub.log("left the match as it was: " + e.message);
      next = spec;
    }
    const args = Array.prototype.slice.call(arguments);
    args[0] = next;
    return original.apply(this, args);
  };
  wrapped.__hubPlusAddon = ID;
  hub.set("main", "launchBotMatch", wrapped);
  hub.log(hub.get("main", "launchBotMatch") === wrapped ? "ready" : "could not hook the match launch");
};
