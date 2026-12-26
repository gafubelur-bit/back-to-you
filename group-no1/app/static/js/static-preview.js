(() => {
    if (!document.querySelector('meta[name="static-preview"]')) return;

    const reportsKey = "back-to-you-local-reports";

    function readLocalReports() {
        try {
            const reports = JSON.parse(localStorage.getItem(reportsKey) || "[]");
            return Array.isArray(reports) ? reports : [];
        } catch (error) {
            console.error("Could not read local preview reports.", error);
            return [];
        }
    }

    function localNotice(message, type = "info") {
        const container = document.getElementById("flashContainer");
        if (!container) return;

        const notice = document.createElement("div");
        notice.className = `alert alert-${type}`;
        notice.setAttribute("role", "status");
        notice.textContent = message;
        container.replaceChildren(notice);
    }

    function addLocalReports(grid) {
        if (!grid) return;

        readLocalReports().forEach((report) => {
            const card = document.createElement("article");
            card.className = "item-card";
            card.dataset.localPreviewReport = "true";
            card.dataset.staticStatus = "active";

            const content = document.createElement("div");
            content.className = "item-card-content";
            const title = document.createElement("h3");
            title.textContent = report.name;
            const location = document.createElement("div");
            location.className = "meta-line";
            location.textContent = `📍 ${report.location}`;
            const description = document.createElement("p");
            description.className = "desc-preview";
            description.textContent = report.description;
            const badges = document.createElement("div");
            badges.className = "badge-row";
            const category = document.createElement("span");
            category.className = "badge";
            category.textContent = report.category;
            const localBadge = document.createElement("span");
            localBadge.className = "badge";
            localBadge.textContent = "This device only";

            badges.append(category, localBadge);
            content.append(title, location, description, badges);
            card.append(content);
            grid.prepend(card);
        });
    }

    function applySearchFilters() {
        const form = document.getElementById("searchFilterForm");
        const grid = document.getElementById("searchResultsGrid");
        if (!form || !grid) return;

        const params = new URLSearchParams(window.location.search);
        const queryField = form.elements.namedItem("q");
        const locationField = form.elements.namedItem("location");
        const categoryField = form.elements.namedItem("category");
        const statusField = form.elements.namedItem("status");
        const query = (params.get("q") || queryField.value).trim().toLowerCase();
        const location = (params.get("location") || locationField.value).trim().toLowerCase();
        const category = (params.get("category") || categoryField.value).toLowerCase();
        const status = (params.get("status") || statusField.value).toLowerCase();

        queryField.value = params.get("q") || queryField.value;
        locationField.value = params.get("location") || locationField.value;
        categoryField.value = category;
        if (statusField) statusField.value = status;

        const cards = Array.from(grid.querySelectorAll(".item-card"));
        let visibleCount = 0;
        cards.forEach((card) => {
            const text = card.textContent.toLowerCase();
            const cardLocation = card.querySelector(".meta-line")?.textContent.toLowerCase() || "";
            const cardCategory = card.querySelector(".badge-row .badge")?.textContent.toLowerCase() || "";
            const cardStatus =
                card.querySelector(".item-status-overlay")?.textContent.toLowerCase() ||
                card.dataset.staticStatus ||
                "";
            const visible =
                (!query || text.includes(query)) &&
                (!location || cardLocation.includes(location)) &&
                (!category || cardCategory.includes(category)) &&
                (!status || cardStatus.includes(status.replace("_", " ")));
            card.hidden = !visible;
            if (visible) visibleCount += 1;
        });

        const resultCount = document.querySelector("[data-static-result-count]");
        const resultLabel = document.querySelector("[data-static-result-label]");
        if (resultCount) resultCount.textContent = String(visibleCount);
        if (resultLabel) resultLabel.textContent = visibleCount === 1 ? "item" : "items";

        let emptyState = document.getElementById("staticSearchEmpty");
        if (!visibleCount) {
            if (!emptyState) {
                emptyState = document.createElement("p");
                emptyState.id = "staticSearchEmpty";
                emptyState.className = "alert alert-info";
                emptyState.textContent = "No items match these filters. Try a different search.";
                grid.after(emptyState);
            }
            emptyState.hidden = false;
        } else if (emptyState) {
            emptyState.hidden = true;
        }

        grid.hidden = visibleCount === 0;
    }

    function initSearch() {
        const grid = document.getElementById("searchResultsGrid");
        addLocalReports(grid);
        applySearchFilters();

        const searchForm = document.getElementById("searchFilterForm");
        if (searchForm) {
            searchForm.addEventListener("submit", (event) => {
                event.preventDefault();
                const params = new URLSearchParams(new FormData(searchForm));
                window.location.href = `/search/?${params.toString()}`;
            });
        }

        document.querySelectorAll('form[action="/items"]:not(#searchFilterForm)').forEach((form) => {
            form.addEventListener("submit", (event) => {
                event.preventDefault();
                const params = new URLSearchParams(new FormData(form));
                window.location.href = `/search/?${params.toString()}`;
            });
        });

        document.addEventListener("click", (event) => {
            const card = event.target.closest(".item-card[data-static-item-id]");
            if (card) {
                window.location.href = `/items/${card.dataset.staticItemId}/`;
            }
        });
        document.addEventListener("keydown", (event) => {
            if (event.key !== "Enter" && event.key !== " ") return;
            const card = event.target.closest(".item-card[data-static-item-id]");
            if (card) {
                event.preventDefault();
                window.location.href = `/items/${card.dataset.staticItemId}/`;
            }
        });
    }

    function initReportForm() {
        const form = document.querySelector('form[action="/items/report"]');
        if (!form) return;

        const submit = form.querySelector('[type="submit"]');
        if (submit) submit.textContent = "Save Local Preview Report";
        const localOnly = document.createElement("p");
        localOnly.className = "alert alert-info";
        localOnly.textContent =
            "Static preview: reports are saved only in this browser and are not shared publicly.";
        form.prepend(localOnly);

        form.addEventListener("submit", (event) => {
            event.preventDefault();
            if (!form.reportValidity()) return;

            const fields = new FormData(form);
            const reports = readLocalReports();
            reports.unshift({
                name: String(fields.get("name") || "").trim(),
                category: String(fields.get("category") || "").trim(),
                description: String(fields.get("public_description") || "").trim(),
                location: String(fields.get("location_found") || "").trim(),
                date: String(fields.get("date_found") || ""),
            });

            try {
                localStorage.setItem(reportsKey, JSON.stringify(reports));
            } catch (error) {
                console.error("Could not save the local preview report.", error);
                localNotice("This browser could not save the preview report.", "error");
                return;
            }

            form.reset();
            localNotice(
                "Saved on this device only. This preview does not publish reports to the shared site.",
                "success",
            );
        });
    }

    document.addEventListener("DOMContentLoaded", () => {
        initSearch();
        initReportForm();
    });
})();
