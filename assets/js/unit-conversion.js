(() => {
    const root = document.querySelector(".mgois-designer");
    const box = root?.querySelector(".mgois-tailor-details");

    if (!box) {
        return;
    }

    const unit = box.querySelector('[data-meta="units"]');
    let previous = unit.value;
    unit.addEventListener("change", () => {
        const next = unit.value;
        if (next === previous) {
            return;
        }

        const factor =
            previous === "in" && next === "cm"
                ? 2.54
                : 1 / 2.54;

        box.querySelectorAll("[data-measure]").forEach((i) => {
            if (i.value !== "") {
                i.value = (Number(i.value) * factor)
                    .toFixed(4)
                    .replace(/0+$/, "")
                    .replace(/\.$/, "");
                i.dispatchEvent(
                    new Event("input", {
                        bubbles: true,
                    })
                );
            }
        });
        previous = next;
    });
})();