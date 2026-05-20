# Football + Tennis Trainer

A personal, self-hostable strength + conditioning app built around evidence-based programming for **football (midfielder) and tennis**, with built-in injury prevention for your **post-ACL knee** and **right ankle history**, and a **calf hypertrophy** bias.

- 4–5 days/week, 45–60 min sessions
- 6-week mesocycle with autoregulated RIR progression and a built-in deload
- Rotating exercise pool — same movement patterns, fresh exercises each week
- Logs locally first; optionally syncs every set to a Google Sheet you own
- Static site → free hosting on GitHub Pages

---

## 1. Try it locally (30 seconds)

Just open `index.html` in your browser. It works fully offline — logs go to localStorage. Sheet sync is optional.

---

## 2. Set up Google Sheet logging (recommended)

1. Create a new Google Sheet — name it whatever you like ("Training Log" is fine).
2. Inside that sheet: **Extensions → Apps Script**.
3. Delete the placeholder code. Open `apps-script.gs` from this repo, copy its contents, paste them into the Apps Script editor.
4. Click the disk icon to save. Project name doesn't matter.
5. Click **Deploy → New deployment**.
   - Click the gear next to "Select type" → choose **Web app**.
   - **Description:** "Trainer endpoint" (or anything).
   - **Execute as:** Me (your email).
   - **Who has access:** Anyone.
   - Click **Deploy**.
6. The first time you'll be asked to authorize — Google will scare you with an "unverified app" warning. That's because you're deploying your own private script. Click **Advanced → Go to (your project) → Allow**.
7. Copy the URL it gives you (ends in `/exec`).
8. In the app: **Settings → Google Sheet sync** → paste the URL → click **Send test row**.
9. Open your sheet — you should see a new tab called `Log` with the test row. Done.

From now on, every set you log in the app auto-appends to your sheet.

---

## 3. Host it on GitHub Pages

1. Create a new repo on GitHub (public or private — Pages works for both).
2. Drop these files at the repo root:
   ```
   index.html
   exercises.js
   program.js
   app.js
   apps-script.gs
   README.md
   ```
3. Push them up.
4. Go to **Settings → Pages**. Under "Build and deployment", set:
   - Source: **Deploy from a branch**
   - Branch: **main** / folder: **/ (root)**
5. Save. Wait ~30s. GitHub gives you a URL like `https://<your-username>.github.io/<your-repo>/`.
6. Bookmark it on your phone. Add to home screen if you want it to feel native.

---

## 4. How the program works

### The split

| Day | Focus |
|---|---|
| **A** | Lower (knee-dominant) + sprint power. Standing calf (gastroc, heavier). |
| **B** | Upper push/pull + tennis rotational power. |
| **C** | Lower (hip-dominant) + posterior chain. Seated calf (soleus, high-rep). |
| **D** | Athletic conditioning — sprints, agility, aerobic. Ankle prehab built in. |
| **E** *(optional 5th)* | Pilates / mobility / active recovery — just logged, not prescribed. |

### The 6-week mesocycle (RIR-driven autoregulation)

| Week | Phase | RIR | Sets mod | Load mod | Note |
|---|---|---|---|---|---|
| 1 | Re-intro | 3 | +0 | +0% | Establish working loads, submax everywhere. |
| 2 | Accumulation | 2.5 | +1 | +0% | Add a set to main lifts. Same loads. |
| 3 | Accumulation+ | 2 | +1 | +2.5% | If last week felt good, nudge loads up. |
| 4 | Intensification | 1.5 | +1 | +5% | Loads climb, volume holds. This week earns the gains. |
| 5 | Peak | 0.5 | +0 | +7.5% | Top single or 3RM on mains. Accessory volume cut 25%. |
| 6 | **DELOAD** | 4 | −2 | −30% | Half the work, two-thirds the load. Pilates, walks, mobility. |

After Week 6, click **Start new 6-week block** in the app — it resets the rotation history so you get fresh exercise choices for the next cycle.

### Why these choices

- **Calves get 9–14 sets/week** split between standing (gastrocnemius, 8–12 reps, off a step for full stretch) and seated/bent-knee (soleus, 15–25 reps with a 2s pause at the stretch). The research is consistent: standing > seated for gastroc growth, long muscle lengths > short, and 9–12 sets/week sits in the sweet spot.
- **Hamstring eccentrics every Day C** (Nordic, slider, GHR). The Nordic alone cuts hamstring injuries roughly in half in soccer populations (Petersen et al.).
- **Copenhagen plank every Day C** — ~41% groin injury reduction in male soccer players (Harøy 2019).
- **Single-leg balance + tibialis work** every Day D for the right ankle. Proprioceptive training measurably cuts ankle sprain rates.
- **Single-leg VMO/Spanish squat work** every Day A for the left knee. Post-ACL knees stay healthy when the quad stays strong and the work is unilateral.
- **Rotational power both sides equally** on Day B. Elite tennis players differ from novices *not* in raw rotational strength but in side-to-side **symmetry**.
- **Repeated sprints (30–40 m × 6–8, 20–30 s rest)** is the best-evidenced format for soccer RSA (repeated-sprint ability).

### Rotation engine

For each slot in each day, the app filters the exercise pool by:
- the movement pattern that slot needs
- the equipment you have available
- your safety filters (knee-safe by default; ankle-easy mode if you toggle it)

Then it picks an exercise you **haven't used in the last 2 weeks**, with a bias toward your favorites. Same movement pattern week-to-week (so you can compare loads), fresh stimulus, no staleness.

---

## 5. Day-to-day usage

1. Open the app, hit **Today**.
2. The "Next up" day card is suggested based on what you last logged. Tap it.
3. The app builds your session — main lifts, accessories, calves, prehab, the lot.
4. Punch in weight, reps, RIR for each set as you go. Tap **Log** to commit.
5. When you're done, hit **✓ Finish session**.
6. Once you've finished all the planned days for the week, hit **Advance to next week →** on the home screen.

### Listening to your body

- If a session feels brutal and the prescribed load is too much, hit a lower load and let RIR be the regulator (target RIR is shown on every slot).
- If a particular movement is bothering you, just hit **Settings → Favorite exercises** and toggle off any exercise you want to avoid (you can also toggle on others to bias the rotation toward them).
- If your ankle is grumbling, flip **Ankle-easy mode** on in Settings — high-impact plyos and sprints will be skipped.
- If you do an unplanned hard session (like yesterday's leg destruction), shift Day C later in the week or sub it for Day E (pilates/recovery).

### Pilates / your existing work

Day E is freeform. The point is to keep one logged "load" per week that represents recovery/movement quality. If you do pilates on a non-gym day, log it on Day E so the calendar stays honest.

---

## 6. The exercise pool

There are ~85 exercises in `exercises.js`, each tagged with:
- movement pattern
- equipment (so the rotation respects what you have today)
- knee_safe (true/false) — post-ACL friendly
- ankle_load (low/mid/high) — for the ankle-easy mode
- sport carryover (football / tennis / both / general)

To add an exercise: open `exercises.js`, copy any line, edit the fields, save. Reload the app. Done.

---

## 7. Files in this repo

| File | What it does |
|---|---|
| `index.html` | UI, all styles. |
| `exercises.js` | The tagged exercise pool. Edit freely. |
| `program.js` | Day templates + 6-week progression rules + rotation engine. |
| `app.js` | UI logic, state, logging, sheet sync. |
| `apps-script.gs` | Google Apps Script that receives logs and writes them to your sheet. |
| `README.md` | This file. |

---

## 8. Sources

Programming is grounded in:
- [Effects of strength training on repeated sprint ability in team sports players (2024 systematic review)](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC11313415/)
- [Enhancing sprint performance in semiprofessional football through repeated-sprint training (2024)](https://pubmed.ncbi.nlm.nih.gov/39547221/)
- [Greater gastrocnemius hypertrophy after partial ROM at long muscle lengths](https://pubmed.ncbi.nlm.nih.gov/37015016/)
- [Triceps surae hypertrophy is greater after standing vs seated calf raises](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC10753835/)
- [Resistance training beyond momentary failure for calf hypertrophy](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC11847862/)
- [Sport-specific training and return to sport after ACL reconstruction (narrative review)](https://pmc.ncbi.nlm.nih.gov/articles/PMC12598428/)
- [Effects of eccentric-oriented strength training post-ACL](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC10305302/)
- [Proprioceptive training for ankle sprain prevention (systematic review + meta-analysis)](https://www.sciencedirect.com/science/article/abs/pii/S1440244014000747)
- [Volume landmarks (MEV/MAV/MRV) for hypertrophy — RP Strength](https://rpstrength.com/blogs/articles/training-volume-landmarks-muscle-growth)
- [Rotational strength training for tennis (Evolution PT)](https://www.evolutionphysicaltherapy.com/post/developing-rotational-power-for-the-tennis-volleyball-and-golf-player/)
