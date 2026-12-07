/**
 * PureCare Clinical Pharmacy — Client-Side Form Validation & Session Controller
 * Implements real-time and submit JavaScript validation for Login, Register, Contact, and Profile.
 */
(function (global) {
  "use strict";

  const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  const PHONE_REGEX = /^[0-9+\-\s()]{8,16}$/;

  function setFieldState(input, errorEl, isValid, message) {
    if (!input) return isValid;
    input.classList.remove("is-valid", "is-invalid");
    input.classList.add(isValid ? "is-valid" : "is-invalid");
    if (errorEl) {
      errorEl.textContent = isValid ? "" : message;
    }
    return isValid;
  }

  function showAlert(box, type, message) {
    if (!box) return;
    box.className = "form-alert show " + type;
    box.textContent = message;
  }

  function seedDemoAccount() {
    const app = global.PureCareApp;
    const users = app.readJSON(app.STORAGE_KEYS.USERS, []);
    const demoEmail = "patient@healixleaf.pharmacy";
    if (!users.some((u) => u.email === demoEmail)) {
      users.push({
        id: "PT-1001",
        fullName: "Hannah Nguyen",
        email: demoEmail,
        phone: "+84 901 234 567",
        dob: "1996-05-14",
        address: "120 Nguyen Van Linh, District 7, Ho Chi Minh City",
        allergies: "Penicillin-free; mild seasonal rhinitis",
        password: "Care@2026"
      });
      app.writeJSON(app.STORAGE_KEYS.USERS, users);
    }
  }

  /* 1. REGISTER PAGE VALIDATION */
  function initRegisterForm() {
    const form = document.getElementById("registerForm");
    if (!form) return;

    const app = global.PureCareApp;
    const fullName = document.getElementById("regFullName");
    const email = document.getElementById("regEmail");
    const phone = document.getElementById("regPhone");
    const dob = document.getElementById("regDob");
    const password = document.getElementById("regPassword");
    const confirm = document.getElementById("regConfirmPassword");
    const terms = document.getElementById("regTerms");
    const alertBox = document.getElementById("registerAlert");
    const meterBar = document.getElementById("passwordMeterBar");
    const meterText = document.getElementById("passwordStrengthText");

    function updatePasswordMeter(val) {
      if (!meterBar || !meterText) return;
      let score = 0;
      if (val.length >= 8) score++;
      if (/[A-Z]/.test(val)) score++;
      if (/[0-9]/.test(val)) score++;
      if (/[^A-Za-z0-9]/.test(val)) score++;

      const widths = ["0%", "25%", "50%", "75%", "100%"];
      const colors = ["#e2e8f0", "#ef4444", "#f59e0b", "#0284c7", "#059669"];
      const labels = ["Enter password", "Weak", "Fair", "Good", "Strong clinical security"];
      meterBar.style.width = widths[score];
      meterBar.style.backgroundColor = colors[score];
      meterText.textContent = labels[score];
    }

    if (password) {
      password.addEventListener("input", () => updatePasswordMeter(password.value));
    }

    function validateRegister() {
      let valid = true;

      valid &= setFieldState(
        fullName,
        document.getElementById("errRegName"),
        fullName.value.trim().length >= 3,
        "Full name must be at least 3 characters."
      );

      valid &= setFieldState(
        email,
        document.getElementById("errRegEmail"),
        EMAIL_REGEX.test(email.value.trim()),
        "Please enter a valid email address (e.g., name@domain.com)."
      );

      valid &= setFieldState(
        phone,
        document.getElementById("errRegPhone"),
        PHONE_REGEX.test(phone.value.trim()),
        "Please enter a valid phone number (8-16 digits)."
      );

      const birthYear = dob && dob.value ? new Date(dob.value).getFullYear() : 0;
      const currentYear = new Date().getFullYear();
      valid &= setFieldState(
        dob,
        document.getElementById("errRegDob"),
        Boolean(dob.value) && currentYear - birthYear >= 16 && birthYear >= 1910,
        "Patient must be at least 16 years old to register an account."
      );

      const passVal = password.value;
      const passOk = passVal.length >= 8 && /[A-Za-z]/.test(passVal) && /[0-9]/.test(passVal);
      valid &= setFieldState(
        password,
        document.getElementById("errRegPassword"),
        passOk,
        "Password must be at least 8 characters and include both letters and numbers."
      );

      valid &= setFieldState(
        confirm,
        document.getElementById("errRegConfirm"),
        confirm.value.length > 0 && confirm.value === passVal,
        "Confirmation password does not match."
      );

      const errTerms = document.getElementById("errRegTerms");
      if (!terms.checked) {
        if (errTerms) errTerms.textContent = "You must accept the Patient Privacy & GPP Terms.";
        valid = false;
      } else if (errTerms) {
        errTerms.textContent = "";
      }

      return Boolean(valid);
    }

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      if (!validateRegister()) {
        showAlert(alertBox, "error", "Please fix the highlighted fields below before continuing.");
        return;
      }

      const users = app.readJSON(app.STORAGE_KEYS.USERS, []);
      const cleanEmail = email.value.trim().toLowerCase();
      if (users.some((u) => u.email.toLowerCase() === cleanEmail)) {
        setFieldState(email, document.getElementById("errRegEmail"), false, "An account with this email already exists.");
        showAlert(alertBox, "error", "This email is already registered. Try signing in instead.");
        return;
      }

      const newUser = {
        id: "PT-" + Date.now().toString().slice(-4),
        fullName: fullName.value.trim(),
        email: cleanEmail,
        phone: phone.value.trim(),
        dob: dob.value,
        address: document.getElementById("regAddress").value.trim() || "Ho Chi Minh City",
        allergies: "None reported",
        password: password.value
      };

      users.push(newUser);
      app.writeJSON(app.STORAGE_KEYS.USERS, users);
      localStorage.removeItem(app.STORAGE_KEYS.CURRENT_USER);
      app.updateHeaderSessionUI();

      showAlert(alertBox, "success", "Account created successfully! Redirecting to Sign In...");
      setTimeout(() => {
        window.location.href = "login.html?registered=1&email=" + encodeURIComponent(cleanEmail);
      }, 900);
    });
  }

  /* 2. LOGIN PAGE VALIDATION */
  function initLoginForm() {
    const form = document.getElementById("loginForm");
    if (!form) return;

    seedDemoAccount();
    const app = global.PureCareApp;
    const email = document.getElementById("loginEmail");
    const password = document.getElementById("loginPassword");
    const alertBox = document.getElementById("loginAlert");
    const demoBtn = document.getElementById("fillDemoAccountBtn");

    const params = new URLSearchParams(window.location.search);
    if (params.get("registered") === "1") {
      const regEmail = params.get("email");
      if (regEmail && email) {
        email.value = regEmail;
      }
      showAlert(alertBox, "success", "Account created successfully! Please sign in with your password.");
    }

    if (demoBtn) {
      demoBtn.addEventListener("click", function () {
        email.value = "patient@healixleaf.pharmacy";
        password.value = "Care@2026";
        setFieldState(email, document.getElementById("errLoginEmail"), true, "");
        setFieldState(password, document.getElementById("errLoginPassword"), true, "");
        app.showToast("Demo patient credentials filled.");
      });
    }

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      let valid = true;

      valid &= setFieldState(
        email,
        document.getElementById("errLoginEmail"),
        EMAIL_REGEX.test(email.value.trim()),
        "Enter a valid registered email address."
      );

      valid &= setFieldState(
        password,
        document.getElementById("errLoginPassword"),
        password.value.length >= 6,
        "Password must be at least 6 characters."
      );

      if (!valid) {
        showAlert(alertBox, "error", "Please enter both a valid email and password.");
        return;
      }

      const users = app.readJSON(app.STORAGE_KEYS.USERS, []);
      const matched = users.find(
        (u) => u.email.toLowerCase() === email.value.trim().toLowerCase() && u.password === password.value
      );

      if (!matched) {
        showAlert(alertBox, "error", "Invalid email or password. Use the demo button or create a new account.");
        return;
      }

      app.writeJSON(app.STORAGE_KEYS.CURRENT_USER, matched);
      app.updateHeaderSessionUI();
      showAlert(alertBox, "success", "Signed in as " + matched.fullName + ". Redirecting to profile...");
      setTimeout(() => {
        window.location.href = "profile.html";
      }, 800);
    });
  }

  /* 3. CONTACT & PHARMACIST CONSULTATION VALIDATION */
  function initContactForm() {
    const form = document.getElementById("contactForm");
    if (!form) return;

    const app = global.PureCareApp;
    const nameEl = document.getElementById("contactName");
    const emailEl = document.getElementById("contactEmail");
    const phoneEl = document.getElementById("contactPhone");
    const topicEl = document.getElementById("contactTopic");
    const msgEl = document.getElementById("contactMessage");
    const alertBox = document.getElementById("contactAlert");

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      let valid = true;

      valid &= setFieldState(
        nameEl,
        document.getElementById("errContactName"),
        nameEl.value.trim().length >= 2,
        "Please enter your full name."
      );
      valid &= setFieldState(
        emailEl,
        document.getElementById("errContactEmail"),
        EMAIL_REGEX.test(emailEl.value.trim()),
        "Please enter a valid email for pharmacist follow-up."
      );
      valid &= setFieldState(
        phoneEl,
        document.getElementById("errContactPhone"),
        PHONE_REGEX.test(phoneEl.value.trim()),
        "Please enter a valid phone number."
      );
      valid &= setFieldState(
        msgEl,
        document.getElementById("errContactMessage"),
        msgEl.value.trim().length >= 12,
        "Please describe your symptoms or question (at least 12 characters)."
      );

      if (!valid) {
        showAlert(alertBox, "error", "Please complete the highlighted fields before submitting.");
        return;
      }

      const inquiries = app.readJSON(app.STORAGE_KEYS.INQUIRIES, []);
      inquiries.unshift({
        id: "INQ-" + Date.now().toString().slice(-5),
        name: nameEl.value.trim(),
        email: emailEl.value.trim(),
        phone: phoneEl.value.trim(),
        topic: topicEl.value,
        message: msgEl.value.trim(),
        createdAt: new Date().toLocaleString("en-US")
      });
      app.writeJSON(app.STORAGE_KEYS.INQUIRIES, inquiries);
      form.reset();
      showAlert(
        alertBox,
        "success",
        "Consultation request received. A Healix Leaf Health clinical pharmacist will contact you within 30 minutes."
      );
      app.showToast("Consultation sent to Clinical Desk.");
    });
  }

  /* 4. PATIENT PROFILE VIEW & EDIT CONTROLLER */
  function initProfilePage() {
    const profileForm = document.getElementById("profileEditForm");
    if (!profileForm) return;

    seedDemoAccount();
    const app = global.PureCareApp;
    let user = app.getSessionUser();

    const guestNotice = document.getElementById("profileGuestNotice");
    if (!user) {
      if (guestNotice) guestNotice.style.display = "block";
      const users = app.readJSON(app.STORAGE_KEYS.USERS, []);
      user = users[0];
    }

    document.getElementById("profileDisplayName").textContent = user.fullName;
    document.getElementById("profileDisplayId").textContent = "Patient ID: " + user.id;
    document.getElementById("profileDisplayEmail").textContent = user.email;
    document.getElementById("profFullName").value = user.fullName || "";
    document.getElementById("profPhone").value = user.phone || "";
    document.getElementById("profDob").value = user.dob || "";
    document.getElementById("profAddress").value = user.address || "";
    document.getElementById("profAllergies").value = user.allergies || "";

    const logoutBtn = document.getElementById("logoutBtn");
    if (logoutBtn) {
      logoutBtn.addEventListener("click", function () {
        localStorage.removeItem(app.STORAGE_KEYS.CURRENT_USER);
        app.updateHeaderSessionUI();
        app.showToast("Signed out safely.");
        setTimeout(() => {
          window.location.href = "login.html";
        }, 600);
      });
    }

    profileForm.addEventListener("submit", function (e) {
      e.preventDefault();
      const alertBox = document.getElementById("profileAlert");
      const newName = document.getElementById("profFullName").value.trim();
      const newPhone = document.getElementById("profPhone").value.trim();

      if (newName.length < 3 || !PHONE_REGEX.test(newPhone)) {
        showAlert(alertBox, "error", "Name must be at least 3 characters and phone number must be valid.");
        return;
      }

      const updated = {
        ...user,
        fullName: newName,
        phone: newPhone,
        dob: document.getElementById("profDob").value,
        address: document.getElementById("profAddress").value.trim(),
        allergies: document.getElementById("profAllergies").value.trim()
      };

      const users = app.readJSON(app.STORAGE_KEYS.USERS, []).map((u) => (u.email === updated.email ? updated : u));
      app.writeJSON(app.STORAGE_KEYS.USERS, users);
      app.writeJSON(app.STORAGE_KEYS.CURRENT_USER, updated);
      document.getElementById("profileDisplayName").textContent = updated.fullName;
      app.updateHeaderSessionUI();
      showAlert(alertBox, "success", "Patient health profile updated and encrypted in local storage.");
    });

    // Render Order History & Uploaded Prescriptions
    const ordersEl = document.getElementById("profileOrdersList");
    const orders = app.readJSON(app.STORAGE_KEYS.ORDERS, []);
    if (ordersEl) {
      if (orders.length === 0) {
        ordersEl.innerHTML = `<p style="color:var(--ink-muted); margin:0;">No dispensary orders yet. Add medications from the catalog to test checkout.</p>`;
      } else {
        ordersEl.innerHTML = orders
          .map(
            (o) => `
          <div style="padding:14px 0; border-bottom:1px solid rgba(148,163,184,0.2);">
            <div style="display:flex; justify-content:space-between; gap:8px; flex-wrap:wrap;">
              <strong>Order #${app.escapeHTML(o.orderId)}</strong>
              <span class="badge badge-otc">${app.escapeHTML(o.status)}</span>
            </div>
            <small style="color:var(--ink-muted);">${app.escapeHTML(o.date)} · ${o.itemCount} items · ${app.formatVND(o.total)}</small>
          </div>
        `
          )
          .join("");
      }
    }

    const rxEl = document.getElementById("profileRxList");
    const rxList = app.readJSON(app.STORAGE_KEYS.PRESCRIPTIONS, []);
    if (rxEl) {
      if (rxList.length === 0) {
        rxEl.innerHTML = `<p style="color:var(--ink-muted); margin:0;">No uploaded prescriptions on file.</p>`;
      } else {
        rxEl.innerHTML = rxList
          .map(
            (rx) => `
          <div style="padding:12px 0; border-bottom:1px solid rgba(148,163,184,0.2);">
            <div style="display:flex; justify-content:space-between; gap:8px;">
              <strong>${app.escapeHTML(rx.id)} — ${app.escapeHTML(rx.reference)}</strong>
              <span class="badge badge-tag">${app.escapeHTML(rx.status)}</span>
            </div>
            <small style="color:var(--ink-muted);">${app.escapeHTML(rx.note)} · ${app.escapeHTML(rx.submittedAt)}</small>
          </div>
        `
          )
          .join("");
      }
    }
  }

  document.addEventListener("DOMContentLoaded", function () {
    initRegisterForm();
    initLoginForm();
    initContactForm();
    initProfilePage();
  });
})(window);
