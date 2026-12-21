(() => {
  // Everything inside this IIFE is completely isolated from the page's window namespace

  const sharedProfile = {
    minDelay: 500,
    maxDelay: 900,

    findElements(predicate, root = document) {
      return Array.from(root.querySelectorAll('*')).filter(predicate);
    },

    and(...predicates) {
      return (el) => predicates.every(predicate => predicate(el));
    },

    or(...predicates) {
      return (el) => predicates.some(predicate => predicate(el));
    },

    hasSibling(siblingPredicate) {
      return (el) => {
        if (!el.parentElement) return false;
        return Array.from(el.parentElement.children).some(
          sibling => sibling !== el && siblingPredicate(sibling)
        );
      };
    },

    hasText(text, caseSensitive = false) {
      return (el) => {
        const elText = caseSensitive ? el.textContent : el.textContent.toLowerCase();
        const target = caseSensitive ? text : text.toLowerCase();
        return elText === target;
      };
    },

    containsText(text, caseSensitive = false) {
      return (el) => {
        const elText = caseSensitive ? el.textContent : el.textContent.toLowerCase();
        const target = caseSensitive ? text : text.toLowerCase();
        return elText.includes(target);
      };
    },

    isTag(tagName) {
      return (el) => el.tagName.toLowerCase() === tagName.toLowerCase();
    },

    hasAttr(attrPredicate) {
      return (el) => Array.from(el.attributes).some(attr => attrPredicate(attr));
    },

    hasAncestor(ancestorPredicate, stopAt = document) {
      return (el) => {
        let current = el.parentElement;
        while (current && current !== stopAt) {
          if (ancestorPredicate(current)) return true;
          current = current.parentElement;
        }
        return false;
      };
    },

    hasCleanText(target, caseSensitive = false) {
      return (el) => {
        const cleanEl = el.textContent.replace(/[^a-z0-9]/gi, "");
        const cleanTarget = target.replace(/[^a-z0-9]/gi, "");
        return caseSensitive
          ? cleanEl === cleanTarget
          : cleanEl.toLowerCase() === cleanTarget.toLowerCase();
      };
    },

    containsCleanText(target, caseSensitive = false) {
      return (el) => {
        const cleanEl = el.textContent.replace(/[^a-z0-9]/gi, "");
        const cleanTarget = target.replace(/[^a-z0-9]/gi, "");
        return caseSensitive
          ? cleanEl.includes(cleanTarget)
          : cleanEl.toLowerCase().includes(cleanTarget.toLowerCase());
      };
    },

    hasNoText(el) {
      return el.textContent.trim() === "";
    },

    findInputByText(text, root = document) {
      return this.findElements(
        this.and(
            this.isTag("input")
          , this.hasAncestor(
                this.and(
                    this.hasNoText
                  , this.hasSibling(this.hasCleanText(text))
                )
              , root
            )
        )
        , root
      )[0];
    },

    runAfterRandomDelay(minMs, maxMs, fn) {
      const min = Number(minMs);
      const max = Number(maxMs);
      const lo = isNaN(min) ? 500 : min;
      const hi = isNaN(max) ? 900 : max;
      const delay = Math.floor(Math.random() * (Math.max(hi, lo) - Math.min(hi, lo) + 1)) + Math.min(hi, lo);
      console.log(`[PTP] waiting ${delay}ms (range ${Math.min(hi, lo)}–${Math.max(hi, lo)})`);
      return setTimeout(fn, delay);
    },

    findAndAnswer(questionID, questionText, answerText, onDone) {
      const q = this.findElements(
        this.and(
            this.hasAttr(a => a.name == "id" && a.value == questionID)
          , this.containsCleanText(questionText)
        )
      )[0];
      if (!q) {
        alert("question not found!!: " + questionText);
        return false;
      }

      if (Array.isArray(answerText)) {
        const textareas = this.findElements(this.isTag("textarea"), q);
        if (textareas.length === 0) {
          alert("textarea not found!!: " + questionText);
          return false;
        }
        if (textareas.length > 1) {
          alert("multiple textareas found (" + textareas.length + ")!!: " + questionText);
          return false;
        }

        const textarea = textareas[0];
        textarea.scrollIntoView({ behavior: "smooth", block: "center" });

        this.runAfterRandomDelay(this.minDelay, this.maxDelay, () => {
          this.setTextareaValue(textarea, answerText[0]);
          if (onDone) {
            this.runAfterRandomDelay(this.minDelay, this.maxDelay, onDone);
          }
        });
        return;
      }

      const inp = this.findInputByText(answerText, q);
      if (!inp) {
        alert("answer not found!!: " + answerText);
        return false;
      }

      inp.scrollIntoView({ behavior: "smooth", block: "center" });

      this.runAfterRandomDelay(this.minDelay, this.maxDelay, () => {
        if (!inp.checked) {
          inp.click();
        }
        if (onDone) {
          this.runAfterRandomDelay(this.minDelay, this.maxDelay, onDone);
        }
      });
    },

    setTextareaValue(textarea, value) {
      textarea.focus();
      const nativeSetter = Object.getOwnPropertyDescriptor(
        window.HTMLTextAreaElement.prototype,
        'value'
      ).set;
      nativeSetter.call(textarea, value);
      textarea.dispatchEvent(new Event('input', { bubbles: true }));
    },

    stickyNote(note) {
      const trigger = this.findElements(
        this.and(
            this.hasAttr(a => a.name == "class" && (a.value == "sticky-note-banner-add-title" || a.value=="sticky-note-badge-eyebrow"))
          , this.or(this.containsCleanText("Add a note to this assessment"), this.containsCleanText("REQUIRED NOTE"))
        )
      )[0];
      if (!trigger) {
        alert("sticky note button not found!!");
        return;
      }
      trigger.scrollIntoView({ behavior: "smooth", block: "center" });
      trigger.click();

      this.runAfterRandomDelay(this.minDelay, this.maxDelay, () => {
        const noteArea = this.findElements(
          this.hasAttr(a => a.name == "class" && a.value == "sticky-note-textarea")
        )[0];
        if (!noteArea) return;
        noteArea.scrollIntoView({ behavior: "smooth", block: "center" });
        this.setTextareaValue(noteArea, note);

        this.runAfterRandomDelay(this.minDelay, this.maxDelay, () => {
          const btn = this.findElements(
            this.and(
                this.isTag("button")
              , this.or(this.containsCleanText("Save"), this.containsCleanText("Update"))
              , this.hasAttr(a => a.name == "class" && a.value == "sticky-note-btn sticky-note-btn-primary")
            )
          )[0];
          if (btn) btn.click();
        });
      });
    },

    answerAll(qaList, stickyNoteText) {
      const step = (index) => {
        if (index >= qaList.length) {
          if (stickyNoteText) {
            this.stickyNote(stickyNoteText);
          }
          return;
        }
        const [questionID, questionText, answerText] = qaList[index];
        this.findAndAnswer(questionID, questionText, answerText, () => step(index + 1));
      };

      step(0);
    }
  };

  // Entry point — payload only
  console.log("[PTP] runner (payload-only) loaded");

  if (window.__PTP_PAYLOAD__) {
    const p = window.__PTP_PAYLOAD__;
    console.log("[PTP] payload delays:", { minDelay: p.minDelay, maxDelay: p.maxDelay });
    if (typeof p.minDelay === "number") sharedProfile.minDelay = p.minDelay;
    if (typeof p.maxDelay === "number") sharedProfile.maxDelay = p.maxDelay;
    console.log("[PTP] active delays:", { minDelay: sharedProfile.minDelay, maxDelay: sharedProfile.maxDelay });
    sharedProfile.answerAll(p.qaList, p.note);
  } else {
    console.log("[PTP] no payload found — nothing to do");
  }
})();
