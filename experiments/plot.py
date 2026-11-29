#!/usr/bin/env python3
"""Make the paper figures from experiments/results/figdata.json -> paper/figures/*.png

  node experiments/export_figdata.mjs && python3 experiments/plot.py
"""
import json
import pathlib

import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np

ROOT = pathlib.Path(__file__).resolve().parent.parent
D = json.loads((ROOT / "experiments" / "results" / "figdata.json").read_text())
FIG = ROOT / "paper" / "figures"
FIG.mkdir(parents=True, exist_ok=True)

INK, MUTED, GRID = "#2b2d35", "#6b6e78", "#e4e1d8"
GOLD, TEAL, PLUM, RUST, SLATE = "#c99a1e", "#2f8f88", "#7a5c9e", "#c0603a", "#8b8f99"
MODE_COL = {"none": TEAL, "satiation": GOLD, "starvation": RUST}
MODE_LAB = {"none": "no mutagen", "satiation": "kick when full", "starvation": "kick when starving"}
APPS = ["relay", "rescue", "escort", "forage", "caretaker"]
TINY = {"relay": "Relay", "rescue": "Rescue", "escort": "President", "forage": "Forage", "caretaker": "Caretaker"}
SHORT = {"relay": "Ansible relay", "rescue": "Search & rescue", "escort": "Protect the president", "forage": "Explore & map", "caretaker": "Caretaker"}

plt.rcParams.update({"font.family": "DejaVu Sans", "font.size": 8.5, "axes.edgecolor": MUTED, "axes.labelcolor": INK,
                     "xtick.color": MUTED, "ytick.color": MUTED, "axes.spines.top": False, "axes.spines.right": False,
                     "axes.grid": True, "grid.color": GRID, "grid.linewidth": 0.6, "axes.titleweight": "bold",
                     "axes.titlesize": 9, "axes.titlecolor": INK, "legend.frameon": False, "savefig.dpi": 220})


def colony_color(k):
    if k == "evolved":
        return TEAL
    if k == "untrained":
        return "#c9c6bd"
    return SLATE if k != "hand-designed" else GOLD


# ---------------- Fig: evolved vs baselines on 50 test worlds ----------------
def fig_results():
    fig, axs = plt.subplots(1, 5, figsize=(7.2, 1.9))
    for ax, a in zip(axs, APPS):
        t = D[a]["test"]
        keys = ["evolved"] + [k for k in t if k not in ("evolved", "untrained", "ring escort", "naive pursuit")]
        y = np.arange(len(keys))[::-1]
        for yy, k in zip(y, keys):
            ax.barh(yy, t[k]["mean"], xerr=t[k]["ci"], color=colony_color(k), height=0.62, error_kw={"lw": 0.8, "ecolor": INK, "capsize": 1.5})
            ax.text(max(t[k]["mean"], 0) + t[k]["ci"] + 0.02, yy, f"{t[k]['mean']:.2f}", va="center", fontsize=7, color=INK)
        ax.set_yticks(y)
        ax.set_yticklabels([k.replace(" (hand)", "\n(hand)") for k in keys], fontsize=7)
        ax.set_title(SHORT[a], fontsize=8.5)
        ax.grid(axis="y", visible=False)
        ax.axvline(0, color=MUTED, lw=0.6)
        ax.set_xlim(0, 1.12)
        ax.tick_params(axis="x", labelsize=7)
    fig.tight_layout(w_pad=0.6)
    fig.savefig(FIG / "fig_results.png")
    plt.close(fig)


# ---------------- Fig: learning curves by mutagen rule ----------------
def fig_curves():
    fig, axs = plt.subplots(1, 5, figsize=(7.2, 2.05))
    for ax, a in zip(axs, APPS):
        best_hand = max(v["mean"] for k, v in D[a]["test"].items() if k not in ("evolved", "untrained"))
        for m in ["none", "satiation", "starvation"]:
            rs = [r for r in D[a]["runs"] if r["mutagen"] == m]
            n = min(len(r["bestEver"]) for r in rs)
            arr = np.array([r["bestEver"][:n] for r in rs])
            ax.plot(arr.mean(0), color=MODE_COL[m], lw=1.4, label=MODE_LAB[m])
            ax.fill_between(range(n), arr.min(0), arr.max(0), color=MODE_COL[m], alpha=0.12, lw=0)
        ax.axhline(best_hand, color=MUTED, ls="--", lw=0.9)
        lo = min(ax.get_ylim()[0], best_hand)
        ax.set_ylim(lo, None)
        ax.set_title(SHORT[a], fontsize=8.5)
        ax.set_xlabel("generation", fontsize=7.5)
        ax.tick_params(labelsize=7)
    axs[0].set_ylabel("best-ever training score", fontsize=7.5)
    h, l = axs[0].get_legend_handles_labels()
    h.append(plt.Line2D([], [], color=MUTED, ls="--", lw=0.9)); l.append("best hand design (test)")
    fig.legend(h, l, loc="lower center", ncol=4, fontsize=7.5, bbox_to_anchor=(0.5, -0.02))
    fig.tight_layout(rect=(0, 0.1, 1, 1), w_pad=0.5)
    fig.savefig(FIG / "fig_curves.png")
    plt.close(fig)


# ---------------- Fig: mutagen ablation + salt gain chosen ----------------
def fig_mechanisms():
    fig, axs = plt.subplots(1, 2, figsize=(7.0, 2.5), gridspec_kw={"width_ratios": [1.35, 1]})
    ax = axs[0]
    modes = ["none", "satiation", "starvation"]
    for i, a in enumerate(APPS):
        hand = max(v["mean"] for k, v in D[a]["test"].items() if k not in ("evolved", "untrained"))
        evo = D[a]["test"]["evolved"]["mean"]
        scale = abs(evo - hand) or 1
        for j, m in enumerate(modes):
            xs = [(r["test"] - hand) / scale for r in D[a]["runs"] if r["mutagen"] == m]
            x0 = i + (j - 1) * 0.24
            ax.scatter([x0] * len(xs), xs, s=11, color=MODE_COL[m], zorder=3, label=MODE_LAB[m] if i == 0 else None)
            ax.plot([x0 - 0.09, x0 + 0.09], [np.mean(xs)] * 2, color=MODE_COL[m], lw=2)
    ax.axhline(0, color=MUTED, ls="--", lw=0.9)
    ax.set_xticks(range(5))
    ax.set_xticklabels([TINY[a] for a in APPS], fontsize=7, rotation=20)
    ax.set_ylabel("rescaled test score\n0 = best hand, 1 = champion", fontsize=7.5)
    ax.set_title("Mutagen rule vs final test score")
    ax.grid(axis="x", visible=False)
    ax.legend(fontsize=7, loc="upper left", ncol=3, bbox_to_anchor=(-0.05, -0.24), columnspacing=0.8)
    ax = axs[1]
    for i, a in enumerate(APPS):
        s = [r["genes"]["salt"] for r in D[a]["runs"]]
        ax.scatter(s, [i] * len(s), s=12, color=TEAL, alpha=0.75, zorder=3)
        ax.scatter([D[a]["hand"]["salt"]], [i], marker="|", s=90, color=GOLD, zorder=4)
    ax.set_xlim(-0.05, 2.0)
    ax.set_yticks(range(5))
    ax.set_yticklabels([TINY[a] for a in APPS], fontsize=7)
    ax.invert_yaxis()
    ax.set_xlabel("salt (oscillator) gain, allowed range 0–2", fontsize=7.5)
    ax.set_title("Salt gain chosen by evolution")
    ax.scatter([], [], s=12, color=TEAL, label="champion of each run")
    ax.scatter([], [], marker="|", s=60, color=GOLD, label="hand design")
    ax.legend(fontsize=7, loc="upper left", ncol=2, bbox_to_anchor=(0, -0.3))
    ax.grid(axis="y", visible=False)
    fig.tight_layout(w_pad=3.0)
    fig.savefig(FIG / "fig_mechanisms.png", bbox_inches="tight")
    plt.close(fig)


# ---------------- Fig: the relay champion's steering weights ----------------
def fig_genes():
    fig, axs = plt.subplots(1, 2, figsize=(6.6, 1.75), gridspec_kw={"width_ratios": [1, 1]})
    for ax, a, modes, mlab in [(axs[0], "relay", ["c", "d"], ["linked", "unlinked"]),
                               (axs[1], "escort", ["q", "a"], ["quiet", "alert"])]:
        F = D[a]["FEATS"]
        g = D[a]["champion"]
        M = np.array([[g[f"{m}_{f}"] for f in F] for m in modes])
        ax.imshow(M, cmap="RdBu", vmin=-4, vmax=4, aspect="auto")
        for i in range(M.shape[0]):
            for j in range(M.shape[1]):
                ax.text(j, i, f"{M[i, j]:.1f}", ha="center", va="center", fontsize=7, color="white" if abs(M[i, j]) > 2.4 else INK)
        ax.set_xticks(range(len(F)))
        ax.set_xticklabels(F, fontsize=7)
        ax.set_yticks(range(len(modes)))
        ax.set_yticklabels(mlab, fontsize=7.5)
        ax.grid(False)
        ax.set_title(f"{TINY[a]} champion", fontsize=8.5)
        for s in ax.spines.values():
            s.set_visible(False)
    fig.tight_layout(w_pad=1.5)
    fig.savefig(FIG / "fig_genes.png")
    plt.close(fig)


if __name__ == "__main__":
    fig_results()
    fig_curves()
    fig_mechanisms()
    fig_genes()
    print("figures written to", FIG)
