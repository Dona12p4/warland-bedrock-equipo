/** Tracks only the control hint, so it can be removed without clearing newer sports messages. */
export class ActionBar {
    static show(player, text) {
        player.onScreenDisplay.setActionBar(text);
        this.notices.set(player.id, { until: Date.now() + 2000, kind: "play" });
        this.controlHints.delete(player.id);
    }
    static showControl(player, ballId, text) {
        player.onScreenDisplay.setActionBar(text);
        this.notices.set(player.id, { until: Date.now() + 2000, kind: "play" });
        this.controlHints.set(player.id, ballId);
    }
    static showScore(player, text) {
        if (Date.now() < (this.notices.get(player.id)?.until ?? 0))
            return;
        player.onScreenDisplay.setActionBar(text);
    }
    static showIfIdle(player, text) {
        const previous = this.notices.get(player.id);
        if (previous?.kind === "play" && Date.now() < previous.until)
            return;
        player.onScreenDisplay.setActionBar(text);
        this.notices.set(player.id, { until: Date.now() + 1500, kind: "dash" });
        this.controlHints.delete(player.id);
    }
    static forgetPlayer(id) {
        this.notices.delete(id);
        this.controlHints.delete(id);
    }
    static clearLostControls(balls, findPlayer) {
        for (const [playerId, ballId] of this.controlHints) {
            if (balls.get(ballId)?.possessorId === playerId)
                continue;
            try {
                const player = findPlayer(playerId);
                // Some Bedrock clients retain the previous action bar for an empty
                // payload; a visible-length blank replaces it immediately.
                if (player?.isValid())
                    player.onScreenDisplay.setActionBar(" ");
                this.controlHints.delete(playerId);
            }
            catch {
                // The entity may be temporarily unavailable; retry on the next tick.
            }
        }
    }
}
ActionBar.controlHints = new Map();
ActionBar.notices = new Map();
