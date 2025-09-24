// ==UserScript==
// @name         GitHub docker tag extractor
// @namespace    http://tampermonkey.net/
// @version      2025-09-24
// @description  a Docker tag extractor from GitHub actions
// @author       You
// @match        https://github.com/*/*
// @icon         https://www.google.com/s2/favicons?sz=64&domain=github.com
// @grant        none
// ==/UserScript==

(function () {
    "use strict";

    const COPY_BUTTON_CLASS_NAME = "c90a_copy_docker_tag_button";

    init();

    listenHrefChange();

    function init() {
        if (!isActionsPage()) {
            return;
        }

        addCopyButtonsWithRetries();
    }

    function listenHrefChange() {
        const originalPushState = history.pushState;

        history.pushState = function pushState(...args) {
            const result = originalPushState.call(this, ...args);

            init();

            return result;
        }
    }

    function isActionsPage() {
        const href = document.location.href;

        return href.endsWith("/actions") || href.match(/.+\/actions\/workflows\/.+/)
    }

    /**
     * Looking for the docker tag in the HTML page text.
     *
     * @param text The HTML page text.
     * @returns {*|null} A docker image tag or null.
     */
    function extractDockerTag(text) {
        const regex = /Docker image: ([\w._-]+)/;

        // Execute the search.
        const match = text.match(regex);

        return match
            ? match[1]
            : null;
    }

    function addCopyButtonsWithRetries(retryCount = 0) {
        // 10 seconds total
        if (retryCount > 10) {
            return;
        }

        if (!addCopyButtons()) {
            setTimeout(() => addCopyButtonsWithRetries(retryCount + 1), 1000);
        }
    }

    function addCopyButtons() {
        const rows = document.querySelectorAll(".Box-row[data-url^=\"/seattle-biosoftware/callisto-web-client/actions/workflow-run/\"]");
        if (!rows.length) {
            return false;
        }

        Array.from(rows).forEach(row => {
            if (row.querySelector(`.${COPY_BUTTON_CLASS_NAME}`)) {
                return;
            }

            const button = createCopyButton(row);
            row.prepend(button);
            row.addEventListener("mouseover", () => button.style.display = "block");
            row.addEventListener("mouseleave", () => button.style.display = "none");
        });

        return true;
    }

    function createCopyButton(row) {
        const button = document.createElement("button");
        button.addEventListener("click", e => {
            e.preventDefault();
            e.stopPropagation();
        });

        button.classList.add(COPY_BUTTON_CLASS_NAME);
        button.style.position = "absolute";
        button.style.padding = "10px";
        button.style.fontWeight = "500";
        button.style.zIndex = "1";
        button.style.background = "#fff";
        button.style.fontSize = "16px";
        button.style.border = "1px solid rgba(0, 0, 0, .24)";
        button.style.borderRadius = "4px";
        button.style.boxShadow = "0 2px 4px 0 rgba(0, 0, 0, .24)";
        button.style.display = "none";
        button.textContent = "Copy Docker Tag";

        button.addEventListener("click", () => onCopyClick(row));

        return button;
    }

    async function onCopyClick(row) {
        const runHtml = await fetchActionRunHtml(row);
        const dockerTag = extractDockerTag(runHtml);
        if (dockerTag) {
            navigator.clipboard.writeText(dockerTag);
            showMessage(`Copied: ${dockerTag}`);
        } else {
            showMessage("No docker tag found!");
        }
    }

    function fetchActionRunHtml(row) {
        const runDataUrl = row.querySelector("a").getAttribute("href");
        return fetch(`https://github.com${runDataUrl}`)
            .then(r => r.text());
    }

    function showMessage(message) {
        const container = getMessageContainer();

        const messageElement = document.createElement("div");
        messageElement.textContent = message;
        messageElement.style.padding = "10px";
        messageElement.style.backgroundColor = "#fff";
        messageElement.style.border = "1px solid rgba(0, 0, 0, .24)";
        messageElement.style.borderRadius = "4px";
        messageElement.style.boxShadow = "0 2px 4px 0 rgba(0, 0, 0, .24)";

        container.innerHTML = "";
        container.appendChild(messageElement);

        setTimeout(() => messageElement.remove(), 5_000);
    }

    function getMessageContainer() {
        const id = "b396_message_container";
        if (!document.getElementById(id)) {
            const container = document.createElement("div");
            container.id = id;
            container.style.display = "flex";
            container.style.gap = "12px";
            container.style.position = "fixed";
            container.style.top = "calc(100% - 60px)";
            container.style.left = "24px";

            document.body.appendChild(container);
        }

        return document.getElementById(id);
    }
})();
