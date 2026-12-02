import { db } from "./firebase.js";
import { collection, addDoc, onSnapshot, serverTimestamp } from "https://www.gstatic.com/firebasejs/10.8.0/firebase-firestore.js";
import { getBookedBusUnits } from "./bus-availability.js";

/* ================= MOBILE MENU ================= */

const menuButton = document.getElementById("menuButton");
const navMenu = document.getElementById("navMenu");

if (menuButton && navMenu) {
    const menuIcon = menuButton.querySelector("i");
    menuButton.addEventListener("click", () => {
        const isExpanded = navMenu.classList.toggle("active");
        menuButton.setAttribute("aria-expanded", String(isExpanded));
        menuButton.setAttribute("aria-label", isExpanded ? "Tutup menu" : "Buka menu");
        menuIcon?.classList.toggle("fa-bars", !isExpanded);
        menuIcon?.classList.toggle("fa-xmark", isExpanded);
    });

    document.querySelectorAll("#navMenu a").forEach(link => {
        link.addEventListener("click", () => {
            navMenu.classList.remove("active");
            menuButton.setAttribute("aria-expanded", "false");
            menuButton.setAttribute("aria-label", "Buka menu");
            menuIcon?.classList.add("fa-bars");
            menuIcon?.classList.remove("fa-xmark");
        });
    });
}

const termsButton = document.getElementById("termsButton");
const termsDialog = document.getElementById("termsDialog");
const termsDialogClose = document.getElementById("termsDialogClose");

if (termsButton instanceof HTMLButtonElement && termsDialog instanceof HTMLDialogElement) {
    termsButton.addEventListener("click", () => termsDialog.showModal());
    termsDialogClose?.addEventListener("click", () => termsDialog.close());

    termsDialog.addEventListener("click", event => {
        const bounds = termsDialog.getBoundingClientRect();
        const isOutsideDialog =
            event.clientX < bounds.left ||
            event.clientX > bounds.right ||
            event.clientY < bounds.top ||
            event.clientY > bounds.bottom;

        if (isOutsideDialog) termsDialog.close();
    });

    termsDialog.addEventListener("keydown", event => {
        if (event.key === "Escape") {
            event.preventDefault();
            termsDialog.close();
        }
    });
}


/* ================= HERO BACKGROUND SLIDER ================= */

const slides = document.querySelectorAll('.hero-slider .slide');
if (slides.length > 0) {
    let currentSlide = 0;
    const slideInterval = 5000; // 5 detik per foto

    function nextSlide() {
        slides[currentSlide].classList.remove('active');
        currentSlide = (currentSlide + 1) % slides.length;
        slides[currentSlide].classList.add('active');
    }

    setInterval(nextSlide, slideInterval);
}


/* ================= PILIH BUS ================= */

const seatFilter = document.getElementById("seatFilter");
const busGrid = document.getElementById("busGrid");
const busFilterStatus = document.getElementById("busFilterStatus");
const fleetToggle = document.getElementById("fleetToggle");

if (seatFilter && busGrid && busFilterStatus && fleetToggle) {
    const featuredUnits = new Set([4, 13, 24, 37, 44, 51]);
    const busCards = Array.from(busGrid.querySelectorAll(".bus-card"));
    const featuredCards = [];

    busCards.forEach(card => {
        const unit = Number(card.querySelector(".bus-info h3")?.textContent.match(/\d+/)?.[0]);
        if (featuredUnits.has(unit)) featuredCards.push(card);
        card.hidden = true;

        const detailLink = document.createElement("a");
        detailLink.className = "bus-card-link";
        detailLink.href = `bus-detail.html?unit=${unit}`;
        detailLink.dataset.unit = String(unit);
        detailLink.setAttribute("aria-label", `Lihat detail bus ${card.querySelector(".bus-info h3").textContent.trim()}`);
        card.prepend(detailLink);
        const selectButton = card.querySelector(".detail-button");
        selectButton.type = "button";
        selectButton.dataset.unit = String(unit);
        const isConfigurable = window.busFleet?.find(bus => bus.unit === unit)?.variants;
        selectButton.innerHTML = isConfigurable
            ? 'Pilih Konfigurasi <i class="fas fa-arrow-right"></i>'
            : 'Tambah ke Form <i class="fas fa-plus"></i>';
    });

    seatFilter.querySelectorAll("option[value]").forEach(option => {
        if (!option.value) {
            option.textContent = `Semua kapasitas (${busCards.length} bus)`;
            return;
        }

        const matchingBuses = busCards.filter(card => {
            const seatCounts = card.querySelector(".seat-badge")?.dataset.seatCounts
                ?.split(",")
                || [card.querySelector(".seat-badge")?.textContent.match(/\d+/)?.[0] || ""];
            return seatCounts.includes(option.value);
        }).length;

        const capacityLabel = option.value === "28"
            ? "28 Seat (Legrest)"
            : `${option.value} Seat`;
        option.textContent = `${capacityLabel} (${matchingBuses} bus)`;
    });

    let showAllBuses = false;
    function updateFleetView() {
        const selectedSeat = seatFilter.value;
        const visibleCards = selectedSeat
            ? busCards.filter(card => {
                const badge = card.querySelector(".seat-badge");
                const seatCounts = badge?.dataset.seatCounts?.split(",")
                    || [badge?.textContent.match(/\d+/)?.[0] || ""];
                return seatCounts.includes(selectedSeat);
            })
            : showAllBuses
                ? busCards
                : featuredCards;
        const visibleCardSet = new Set(visibleCards);

        busCards.forEach(card => {
            card.hidden = !visibleCardSet.has(card);
        });
        busGrid.hidden = false;
        fleetToggle.hidden = false;
        fleetToggle.setAttribute("aria-expanded", String(showAllBuses));

        if (selectedSeat) {
            busFilterStatus.textContent = `Menampilkan ${visibleCards.length} bus dengan kapasitas ${selectedSeat} seat.`;
        } else if (showAllBuses) {
            busFilterStatus.textContent = `Menampilkan seluruh armada (${busCards.length} bus).`;
        } else {
            busFilterStatus.textContent = `Menampilkan ${featuredCards.length} pilihan dari ${busCards.length} bus.`;
        }

        fleetToggle.querySelector("span").textContent = showAllBuses
            ? `Tampilkan ${featuredCards.length} armada pilihan`
            : `Lihat semua armada (${busCards.length})`;
        fleetToggle.querySelector("i").className = showAllBuses
            ? "fa-solid fa-arrow-up"
            : "fa-solid fa-arrow-right";
    }

    seatFilter.addEventListener("change", () => {
        updateFleetView();
        syncBusDetailLinks();
    });
    fleetToggle.addEventListener("click", () => {
        const isCollapsingFleet = showAllBuses;
        showAllBuses = !showAllBuses;
        seatFilter.value = "";
        updateFleetView();
        syncBusDetailLinks();

        if (isCollapsingFleet) {
            document.getElementById("armada")?.scrollIntoView({ behavior: "smooth", block: "start" });
        }
    });

    updateFleetView();
}

function selectBus(busName) {
    const unitMatch = busName.match(/(?:Unit\s+)?(\d+)/i);
    const unit = unitMatch ? String(Number(unitMatch[1])) : "";
    if (!unit) {
        console.error("Tidak dapat memilih bus: nomor unit tidak ditemukan.");
        return;
    }
    const bus = busFleet?.find(item => String(item.unit) === unit);
    if (bus?.variants) {
        const variant = seatFilter?.value === "28" ? "legrest" : "standard";
        window.location.href = getBusDetailHref(unit, variant);
        return;
    }
    if (isUnitUnavailable(unit)) {
        window.alert("Unit bus ini sedang Booked atau ketersediaannya belum dapat diverifikasi.");
        return;
    }

    if (!reservationBusList || !Array.isArray(busFleet)) {
        window.location.href = getBusDetailHref(unit);
        return;
    }

    const selects = getReservationBusSelects();
    const selectedSelect = selects.find(select => select.value === unit);
    if (selectedSelect) {
        reservationForm.scrollIntoView({ behavior: "smooth" });
        selectedSelect.focus();
        return;
    }

    const emptySelect = selects.find(select => !select.value);
    if (emptySelect) {
        emptySelect.value = unit;
        syncReservationBusOptions();
        updateReservationPrice();
        emptySelect.focus();
    } else {
        addReservationBus(unit);
        const updatedSelects = getReservationBusSelects();
        updatedSelects[updatedSelects.length - 1]?.focus();
    }

    reservationForm.scrollIntoView({ behavior: "smooth" });
}

window.selectBus = selectBus;


/* ================= RESERVASI FORM (WHATSAPP) ================= */

const reservationForm = document.getElementById("reservationForm");
const reservationBusList = document.getElementById("busList");
const addReservationBusButton = document.getElementById("addBusButton");
const reservationDestinationSelect = document.getElementById("tujuan");
const reservationDurationSelect = document.getElementById("durasi");
const reservationPriceInput = document.getElementById("harga");
const reservationDateInput = document.getElementById("tanggal");
const availabilityStatus = document.getElementById("reservationAvailabilityStatus");
const busFleet = window.busFleet;

const reservationPriceList = [
    { id: "jakarta-city", destination: "Dalam Kota, Jakarta Area (City Tour)", rates: { 1: [3400000, 2600000], 2: [5200000, 4200000] } },
    { id: "gadog-purwakarta", destination: "Gadog, Cisarua, Lido, Cijeruk, Pancawati, Purwakarta", rates: { 1: [4000000, 3200000], 2: [6700000, 5200000] } },
    { id: "bandung-area", destination: "Bandung, Lembang, Subang, Ciater, Sukabumi, Cianjur, Anyer, Carita", rates: { 1: [4700000, 4000000], 2: [7900000, 6500000] } },
    { id: "jatinangor-pelabuhan-ratu", destination: "Jatinangor, Pengalengan, Ciwidey, Pelabuhan Ratu", rates: { 1: [5500000, 4500000], 2: [8500000, 7000000] } },
    { id: "tanjung-lesung", destination: "Tanjung Lesung", rates: { 1: [6200000, 5000000], 2: [9200000, 7500000] } },
    { id: "panjalu-pamijahan", destination: "Panjalu, Haruman, Pemalang, Pekalongan, Cirebon, Pamijahan", rates: { 1: [6800000, 5700000], 2: [9800000, 8300000] } },
    { id: "pangandaran", destination: "Pangandaran", rates: { 3: [13000000, 11000000] } },
    { id: "yogyakarta-palembang-muria", destination: "Yogyakarta, Palembang, Muria", rates: { 3: [14200000, 10900000], 4: [18200000, 12900000] } },
    { id: "ziarah-wali-bangkalan", destination: "Ziarah Wali Songo, Madura Bangkalan", rates: { 5: [24700000, 17300000] } },
    { id: "bali", destination: "Bali", rates: { 8: [38300000, 25800000] } },
    { id: "depok-bogor", destination: "Depok, Tangerang, Ciputat, Parung, Karawang, Bogor", rates: { 1: [3700000, 3000000], 2: [6200000, 4700000] } },
    { id: "gunung-mas-ciloto", destination: "Gunung Mas, Puncak Pass, Cibodas, Cipanas, Ciloto", rates: { 1: [4200000, 3400000], 2: [7200000, 5500000] } },
    { id: "ziarah-banten-soreang", destination: "Ziarah Banten, Al-Jabar, Al-Mumtaz, Soreang", rates: { 1: [5000000, 4200000], 2: [8200000, 6700000] } },
    { id: "indramayu-al-kamil", destination: "Indramayu, Garut, Cirebon, Kuningan, Sumedang, Al-Kamil", rates: { 1: [5700000, 4700000], 2: [8700000, 7300000] } },
    { id: "brebes-guci", destination: "Brebes, Tegal, Guci", rates: { 2: [9500000, 7800000] } },
    { id: "cirebon-demak-kudus", destination: "Cirebon, Demak, Kudus", rates: { 2: [10000000, 8500000] } },
    { id: "purwokerto-purbalingga", destination: "Purwokerto, Wonosobo, Dieng, Lampung, Semarang, Purbalingga", rates: { 2: [10200000, 8700000], 3: [13700000, 12200000] } },
    { id: "yogyakarta-bromo", destination: "Yogyakarta, Malang, Batu, Bromo", rates: { 4: [19200000, 13700000], 5: [23700000, 16700000] } },
    { id: "ziarah-wali-sumenep", destination: "Ziarah Wali Songo, Madura Kalianget, Sumenep", rates: { 6: [27300000, 20300000] } },
    { id: "lombok", destination: "Lombok", rates: { 10: [45300000, 30300000] } }
];

const busPriceClassBySeat = {
    35: "medium",
    39: "medium",
    46: "big",
    50: "big",
    59: "big"
};
const formatRupiah = amount => `Rp ${amount.toLocaleString("id-ID")}`;
const reservationBusStorageKey = "msm_reservation_bus_units";
const reservationVariantStorageKey = "msm_reservation_bus_variants";
const reservationDateStorageKey = "msm_reservation_date";
const reservationDurationStorageKey = "msm_reservation_duration";
const reservationDestinationStorageKey = "msm_reservation_destination";
let bookedTrips = [];
let reservationsLoaded = false;
let availabilityError = false;
let availabilityErrorCode = "";

function getBookedUnits() {
    return getBookedBusUnits(
        bookedTrips,
        reservationDateInput?.value,
        reservationDurationSelect?.value
    );
}

function getBusDetailHref(unit, variantId = "standard") {
    const params = new URLSearchParams({ unit: String(unit) });
    const bus = busFleet?.find(item => String(item.unit) === String(unit));
    if (bus?.variants) {
        params.set("variant", bus.variants[variantId] ? variantId : "standard");
    }
    const date = reservationDateInput?.value || sessionStorage.getItem(reservationDateStorageKey);
    const destination = reservationDestinationSelect?.value || sessionStorage.getItem(reservationDestinationStorageKey);
    const duration = reservationDurationSelect?.value || sessionStorage.getItem(reservationDurationStorageKey);

    if (date) params.set("date", date);
    if (destination) params.set("tujuan", destination);
    if (duration) params.set("durasi", duration);
    return `bus-detail.html?${params.toString()}`;
}

function syncBusDetailLinks() {
    busGrid?.querySelectorAll(".bus-card-link").forEach(link => {
        const variant = seatFilter?.value === "28" ? "legrest" : "standard";
        link.href = getBusDetailHref(link.dataset.unit, variant);
    });
}

function saveReservationSchedule() {
    const date = reservationDateInput?.value;
    const destination = reservationDestinationSelect?.value;
    const duration = reservationDurationSelect?.value;

    if (date) sessionStorage.setItem(reservationDateStorageKey, date);
    else sessionStorage.removeItem(reservationDateStorageKey);
    if (destination) sessionStorage.setItem(reservationDestinationStorageKey, destination);
    else sessionStorage.removeItem(reservationDestinationStorageKey);
    if (duration) sessionStorage.setItem(reservationDurationStorageKey, duration);
    else sessionStorage.removeItem(reservationDurationStorageKey);
    syncBusDetailLinks();
}

function isUnitUnavailable(unit, bookedUnits = getBookedUnits()) {
    return !reservationsLoaded || availabilityError || bookedUnits.has(String(unit));
}

function updateAvailabilityStatus(bookedUnits) {
    if (!availabilityStatus) return;
    if (availabilityError) {
        availabilityStatus.textContent = availabilityErrorCode === "permission-denied"
            ? "Akses ketersediaan ditolak. Publikasikan firestore.rules di Firebase, lalu muat ulang halaman."
            : "Ketersediaan bus gagal dimuat. Periksa koneksi Firebase, lalu muat ulang halaman.";
    } else if (!reservationsLoaded) {
        availabilityStatus.textContent = "Memuat ketersediaan bus...";
    } else if (!reservationDateInput?.value) {
        availabilityStatus.textContent = "Pilih tanggal perjalanan untuk melihat ketersediaan bus.";
    } else if (bookedUnits.size > 0) {
        availabilityStatus.textContent = `${bookedUnits.size} unit bus tidak tersedia pada jadwal ini.`;
    } else {
        availabilityStatus.textContent = "Unit bus tersedia pada tanggal yang dipilih.";
    }
}

function getReservationBusSelects() {
    return Array.from(reservationBusList?.querySelectorAll(".reservation-bus-select") || []);
}

function getStoredReservationBusVariants() {
    const storedVariants = sessionStorage.getItem(reservationVariantStorageKey) || "";
    return new Map(storedVariants.split(",").filter(Boolean).map(entry => {
        const [unit, variant] = entry.split(":");
        return [unit, variant];
    }));
}

function getReservationBusVariantSelect(select) {
    return select.closest(".reservation-bus-row")?.querySelector(".reservation-bus-variant") || null;
}

function getSelectedReservationVariant(select) {
    const variantSelect = getReservationBusVariantSelect(select);
    return variantSelect && !variantSelect.hidden ? variantSelect.value : "standard";
}

function saveReservationBusSelection() {
    const selects = getReservationBusSelects();
    const selectedUnits = [...new Set(selects.map(select => select.value).filter(Boolean))];
    const selectedVariants = selects
        .filter(select => select.value && busFleet.find(bus =>
            String(bus.unit) === select.value && bus.variants
        ))
        .map(select => `${select.value}:${getSelectedReservationVariant(select)}`);

    if (selectedUnits.length > 0) {
        sessionStorage.setItem(reservationBusStorageKey, selectedUnits.join(","));
    } else {
        sessionStorage.removeItem(reservationBusStorageKey);
    }

    if (selectedVariants.length > 0) {
        sessionStorage.setItem(reservationVariantStorageKey, selectedVariants.join(","));
    } else {
        sessionStorage.removeItem(reservationVariantStorageKey);
    }
}

function syncBusCardSelection() {
    const bookedUnits = getBookedUnits();
    const selectedUnits = new Set(
        getReservationBusSelects().map(select => select.value).filter(Boolean)
    );

    busGrid?.querySelectorAll(".detail-button").forEach(button => {
        const isSelected = selectedUnits.has(button.dataset.unit);
        const isBooked = bookedUnits.has(button.dataset.unit);
        const isLoading = !reservationsLoaded && !availabilityError;
        const isUnavailable = isBooked || isLoading || availabilityError;
        const bus = busFleet.find(item => String(item.unit) === button.dataset.unit);
        button.disabled = isSelected || isUnavailable;
        button.setAttribute("aria-pressed", String(isSelected));
        button.innerHTML = isBooked
            ? 'Booked <i class="fas fa-ban" aria-hidden="true"></i>'
            : isSelected
                ? 'Sudah di Form <i class="fas fa-check" aria-hidden="true"></i>'
                : availabilityError
                    ? 'Ketersediaan gagal dimuat'
                    : isLoading
                    ? 'Memuat ketersediaan'
                    : bus?.variants
                        ? 'Pilih Konfigurasi <i class="fas fa-arrow-right" aria-hidden="true"></i>'
                        : 'Tambah ke Form <i class="fas fa-plus" aria-hidden="true"></i>';
    });
}

function updateReservationBusVariantControl(select, bus, variantId, isUnavailable) {
    const variantSelect = getReservationBusVariantSelect(select);
    if (!variantSelect) return;

    const row = select.closest(".reservation-bus-row");
    if (!bus?.variants) {
        row?.classList.remove("has-variant");
        variantSelect.hidden = true;
        variantSelect.disabled = true;
        variantSelect.replaceChildren();
        return;
    }

    row?.classList.add("has-variant");
    variantSelect.hidden = false;
    variantSelect.disabled = isUnavailable;
    variantSelect.setAttribute("aria-label", `Pilih konfigurasi ${bus.name}`);
    variantSelect.replaceChildren(...Object.entries(bus.variants).map(([id, configuration]) => {
        const label = configuration.dailyRate
            ? `${configuration.label} - ${formatRupiah(configuration.dailyRate)} / hari`
            : `${configuration.label} (${configuration.seatCount} Seat)`;
        return new Option(label, id);
    }));
    variantSelect.value = bus.variants[variantId] ? variantId : "standard";
}

function syncReservationBusOptions() {
    const selects = getReservationBusSelects();
    const bookedUnits = getBookedUnits();
    const selectedUnits = selects.map(select => select.value || select.dataset.requestedUnit || "").filter(Boolean);
    const storedVariants = getStoredReservationBusVariants();

    selects.forEach((select, selectIndex) => {
        const selectedUnit = select.value || select.dataset.requestedUnit || "";
        const selectedVariant = select.value
            ? getSelectedReservationVariant(select)
            : select.dataset.requestedVariant || storedVariants.get(selectedUnit) || "standard";
        const unavailableUnits = new Set(
            selectedUnits.filter((unit, index) => index !== selectIndex && unit)
        );
        select.replaceChildren(new Option("Pilih unit bus", ""));

        busFleet.forEach(bus => {
            if (!unavailableUnits.has(String(bus.unit))) {
                const isBooked = bookedUnits.has(String(bus.unit));
                const isLoading = !reservationsLoaded && !availabilityError;
                const isUnavailable = isLoading || availabilityError || isBooked;
                const availabilityLabel = isBooked
                    ? " - Booked"
                    : availabilityError
                        ? " - Ketersediaan gagal dimuat"
                        : isLoading
                            ? " - Memuat ketersediaan"
                            : "";
                const busLabel = bus.variants
                    ? `${bus.name} (${bus.seatCount} / ${bus.variants.legrest.seatCount} Seat - tersedia Legrest)`
                    : `${bus.name} (${bus.seatCount} Seat)`;
                const option = new Option(
                    `${busLabel}${availabilityLabel}`,
                    bus.unit
                );
                option.disabled = isUnavailable;
                select.add(option);
            }
        });

        select.value = selectedUnit;
        const bus = busFleet.find(item => String(item.unit) === selectedUnit);
        const isUnavailable = !reservationsLoaded || availabilityError || bookedUnits.has(selectedUnit);
        updateReservationBusVariantControl(select, bus, selectedVariant, isUnavailable);
        delete select.dataset.requestedUnit;
        delete select.dataset.requestedVariant;
    });

    const canAddBus = selects.length < busFleet.length && reservationsLoaded && !availabilityError;
    if (addReservationBusButton) {
        addReservationBusButton.disabled = !canAddBus;
    }

    reservationBusList?.querySelectorAll(".remove-bus-button").forEach(button => {
        button.disabled = selects.length === 1;
    });

    saveReservationBusSelection();
    syncBusCardSelection();
    updateAvailabilityStatus(bookedUnits);
}

function addReservationBus(unit = "", variant = "standard") {
    const row = document.createElement("div");
    row.className = "reservation-bus-row";

    const select = document.createElement("select");
    select.className = "reservation-bus-select";
    select.setAttribute("aria-label", `Pilih unit bus ${getReservationBusSelects().length + 1}`);
    select.required = true;
    if (unit) {
        select.dataset.requestedUnit = unit;
        select.dataset.requestedVariant = variant;
    }
    const variantSelect = document.createElement("select");
    variantSelect.className = "reservation-bus-variant";
    variantSelect.setAttribute("aria-label", "Pilih konfigurasi bus");
    variantSelect.hidden = true;
    variantSelect.disabled = true;
    variantSelect.addEventListener("change", () => {
        saveReservationBusSelection();
        updateReservationPrice();
    });
    select.addEventListener("change", () => {
        const isDuplicate = select.value && getReservationBusSelects().some(other =>
            other !== select && other.value === select.value
        );
        if (isDuplicate) {
            window.alert("Unit fisik yang sama tidak dapat dipilih lebih dari sekali.");
            select.value = "";
        }
        variantSelect.value = "standard";
        syncReservationBusOptions();
        updateReservationPrice();
    });

    const removeButton = document.createElement("button");
    removeButton.type = "button";
    removeButton.className = "remove-bus-button";
    removeButton.setAttribute("aria-label", "Hapus unit bus");
    removeButton.innerHTML = '<i class="fa-solid fa-trash" aria-hidden="true"></i>';
    removeButton.addEventListener("click", () => {
        row.remove();
        syncReservationBusOptions();
        updateReservationPrice();
    });

    row.append(select, variantSelect, removeButton);
    reservationBusList.appendChild(row);
    syncReservationBusOptions();
    updateReservationPrice();
}

function getReservationBusPrices() {
    const route = reservationPriceList.find(item => item.id === reservationDestinationSelect?.value);
    const duration = Number(reservationDurationSelect?.value);
    const selects = getReservationBusSelects();

    if (!route || !duration || selects.length === 0 || selects.some(select =>
        !select.value || isUnitUnavailable(select.value)
    )) {
        return null;
    }

    const buses = selects.map(select => {
        const bus = busFleet.find(item => String(item.unit) === select.value);
        const variantId = getSelectedReservationVariant(select);
        const configuration = bus?.variants?.[variantId] || bus;
        const seatCount = configuration?.seatCount || bus?.seatCount;
        const priceClass = busPriceClassBySeat[seatCount];
        const classRate = priceClass === "big" ? 0 : priceClass === "medium" ? 1 : -1;
        const unitPrice = Number.isSafeInteger(configuration?.dailyRate)
            ? configuration.dailyRate * duration
            : classRate < 0 ? null : route.rates[duration]?.[classRate];

        return bus && Number.isSafeInteger(unitPrice)
            ? { bus, configuration, variantId, seatCount, unitPrice }
            : null;
    });

    return buses.every(Boolean) ? buses : null;
}

function getReservationBusLabel({ bus, configuration }) {
    return bus.variants
        ? `${bus.name} - ${configuration.label}`
        : `${bus.name} (${configuration.seatCount || bus.seatCount} Seat)`;
}

function updateReservationPrice() {
    if (!reservationPriceInput) return;

    const busPrices = getReservationBusPrices();
    const totalPrice = busPrices?.reduce((total, item) => total + item.unitPrice, 0);
    if (!Number.isSafeInteger(totalPrice)) {
        reservationPriceInput.value = "";
        return;
    }

    reservationPriceInput.value = formatRupiah(totalPrice);
}

function resetReservationForm() {
    reservationForm.reset();
    sessionStorage.removeItem(reservationDateStorageKey);
    sessionStorage.removeItem(reservationDurationStorageKey);
    sessionStorage.removeItem(reservationDestinationStorageKey);
    sessionStorage.removeItem(reservationVariantStorageKey);
    reservationDurationSelect.replaceChildren(new Option("Pilih tujuan terlebih dahulu", ""));
    reservationDurationSelect.disabled = true;
    reservationBusList.replaceChildren();
    addReservationBus();
    syncBusDetailLinks();
}

const reservationParams = new URLSearchParams(window.location.search);
const requestedUnit = reservationParams.get("unit");
const requestedVariant = reservationParams.get("variant") || "standard";
const requestedSeat = reservationParams.get("seat");
const requestedDate = reservationParams.get("date") || sessionStorage.getItem(reservationDateStorageKey) || "";
const requestedDestination = reservationParams.get("tujuan") || sessionStorage.getItem(reservationDestinationStorageKey) || "";
const requestedDuration = reservationParams.get("durasi") || sessionStorage.getItem(reservationDurationStorageKey) || "";

if (reservationDateInput && /^\d{4}-\d{2}-\d{2}$/.test(requestedDate)) {
    reservationDateInput.value = requestedDate;
}

if (reservationBusList) {
    if (!Array.isArray(busFleet)) {
        console.error("Data armada belum dapat dimuat untuk form reservasi.");
        addReservationBusButton.disabled = true;
        const message = document.createElement("p");
        message.textContent = "Data armada tidak tersedia. Silakan coba lagi.";
        reservationBusList.appendChild(message);
    } else {
        const savedUnits = sessionStorage.getItem(reservationBusStorageKey)
            ?.split(",")
            .filter(unit => busFleet.some(bus => String(bus.unit) === unit)) || [];
        const selectedUnits = new Set(savedUnits);
        const requestedBus = busFleet.find(bus => String(bus.unit) === requestedUnit)
            || busFleet.find(bus => bus.seatCount === Number(requestedSeat)
                || Object.values(bus.variants || {}).some(variant => variant.seatCount === Number(requestedSeat)));

        if (requestedBus) {
            selectedUnits.add(String(requestedBus.unit));
        }

        if (selectedUnits.size > 0) {
            const storedVariants = getStoredReservationBusVariants();
            selectedUnits.forEach(unit => {
                const variant = unit === requestedUnit
                    ? requestedVariant
                    : storedVariants.get(unit) || "standard";
                addReservationBus(unit, variant);
            });
        } else {
            addReservationBus();
        }

        addReservationBusButton.addEventListener("click", () => addReservationBus());
    }
}

if (reservationBusList && Array.isArray(busFleet)) {
    onSnapshot(collection(db, "busAvailability"), snapshot => {
        bookedTrips = snapshot.docs.map(documentSnapshot => documentSnapshot.data());
        reservationsLoaded = true;
        availabilityError = false;
        availabilityErrorCode = "";
        syncReservationBusOptions();
        updateReservationPrice();
    }, error => {
        console.error("Gagal memuat ketersediaan bus:", error);
        availabilityError = true;
        availabilityErrorCode = error.code || "";
        reservationsLoaded = true;
        syncReservationBusOptions();
    });
}

if (reservationForm && reservationDestinationSelect && reservationDurationSelect) {
    reservationPriceList.forEach(route => {
        reservationDestinationSelect.add(new Option(route.destination, route.id));
    });

    reservationDestinationSelect.addEventListener("change", () => {
        const route = reservationPriceList.find(item => item.id === reservationDestinationSelect.value);
        reservationDurationSelect.replaceChildren(new Option(
            route ? "Pilih durasi perjalanan" : "Pilih tujuan terlebih dahulu",
            ""
        ));

        if (route) {
            Object.keys(route.rates).forEach(days => {
                reservationDurationSelect.add(new Option(`${days} Hari`, days));
            });
        }

        reservationDurationSelect.disabled = !route;
        if (route && reservationDestinationSelect.value === requestedDestination && requestedDuration) {
            reservationDurationSelect.value = requestedDuration;
        }
        saveReservationSchedule();
        syncReservationBusOptions();
        updateReservationPrice();
    });

    reservationDateInput?.addEventListener("change", () => {
        saveReservationSchedule();
        syncReservationBusOptions();
        updateReservationPrice();
    });
    reservationDurationSelect.addEventListener("change", () => {
        saveReservationSchedule();
        syncReservationBusOptions();
        updateReservationPrice();
    });

    if (reservationPriceList.some(route => route.id === requestedDestination)) {
        reservationDestinationSelect.value = requestedDestination;
        reservationDestinationSelect.dispatchEvent(new Event("change"));
    } else {
        saveReservationSchedule();
    }
    syncBusDetailLinks();

    reservationForm.addEventListener("submit", async function(event) {
        event.preventDefault();

        const nama = document.getElementById("nama").value;
        const tanggal = document.getElementById("tanggal").value;
        const tujuan = document.getElementById("tujuan").value;
        const durasi = document.getElementById("durasi").value;
        const penjemputan = document.getElementById("penjemputan").value;
        const jam = document.getElementById("jam").value;
        const telepon = document.getElementById("telepon").value;
        const harga = document.getElementById("harga").value;
        const route = reservationPriceList.find(item => item.id === tujuan);
        const busPrices = getReservationBusPrices();

        if (!reservationsLoaded || availabilityError) {
            window.alert("Ketersediaan bus belum dapat diverifikasi. Silakan muat ulang halaman.");
            return;
        }
        if (!route || !busPrices || !harga) {
            window.alert("Pilih tujuan, durasi, dan harga yang tersedia untuk setiap unit bus.");
            return;
        }

        const bookedUnits = getBookedUnits();
        if (busPrices.some(({ bus }) => bookedUnits.has(String(bus.unit)))) {
            window.alert("Salah satu unit bus sudah Booked pada jadwal ini. Silakan pilih unit lain.");
            syncReservationBusOptions();
            return;
        }

        const dateObject = new Date(`${tanggal}T00:00:00`);
        const tanggalFormatted = dateObject.toLocaleDateString("id-ID", {
            weekday: "long",
            year: "numeric",
            month: "long",
            day: "numeric"
        });
        const message =
`🚌 *PT. AFA WISATA | MSM ASYROF*

📝 *CUSTOMER RESERVASI FORM*

━━━━━━━━━━━━━━━━━━━━

👤 *Nama Pemesan*
${nama}

🗓️ *Hari, Tanggal*
${tanggalFormatted}

🚩 *Lokasi Tujuan*
${route.destination}

🗓️ *Durasi*
${durasi} Hari

🏠 *Lokasi Penjemputan*
${penjemputan}

⏰ *Jam Standby*
${jam}

🚌 *Unit Bus (Seat)*
${busPrices.map((item, index) => `${index + 1}. ${getReservationBusLabel(item)} — ${formatRupiah(item.unitPrice)}`).join("\n")}

📝 *Jumlah Unit*
${busPrices.length} Unit

☎️ *No. Telpon*
${telepon}

💰 *Estimasi Harga Total*
${harga}

━━━━━━━━━━━━━━━━━━━━

Mohon informasi ketersediaan unit dan konfirmasi reservasi.

Terima kasih 🙏`;

        const whatsappWindow = window.open("about:blank", "_blank");
        if (!whatsappWindow) {
            window.alert("WhatsApp tidak dapat dibuka. Izinkan pop-up browser, lalu kirim kembali form.");
            return;
        }

        try {
            await addDoc(collection(db, "reservations"), {
                nama: nama.trim(),
                tanggal,
                tujuan: route.destination,
                durasi,
                penjemputan: penjemputan.trim(),
                jam,
                telepon: telepon.trim(),
                buses: busPrices.map(getReservationBusLabel),
                busUnits: busPrices.map(({ bus }) => bus.unit),
                harga,
                status: "pending",
                createdAt: serverTimestamp()
            });
        } catch (error) {
            console.error("Gagal menyimpan reservasi ke database:", error);
            whatsappWindow.close();
            window.alert("Terjadi kesalahan saat menyimpan reservasi. Silakan coba lagi.");
            return;
        }

        const nomorAdmin = "6281298801827";
        const whatsappURL = "https://api.whatsapp.com/send?phone=" + nomorAdmin + "&text=" + encodeURIComponent(message);
        whatsappWindow.location.href = whatsappURL;
        resetReservationForm();
    });
}


/* ================= ANIMASI ANGKA BERGERAK (COUNTER) & RESET KE 0 PER HARI ================= */

document.addEventListener("DOMContentLoaded", function() {
    // 1. Logika Pengunjung Real-Time & Reset ke 0 Per Hari
    const visitorCounterEl = document.querySelector('.counter[data-target="1010"]');
    
    if (visitorCounterEl) {
        const today = new Date().toISOString().slice(0, 10); // Format: YYYY-MM-DD
        const lastVisitDate = localStorage.getItem("msm_visit_date");
        
        // Ambil jumlah pengunjung hari ini, default-nya mulai dari 0 jika belum ada/sudah ganti hari
        let dailyVisitors = parseInt(localStorage.getItem("msm_daily_visitors")) || 0;

        if (lastVisitDate !== today) {
            // Jika sudah berganti hari, reset total pengunjung hari ini menjadi 0 (atau langsung dihitung 1 untuk pengunjung pertama)
            localStorage.setItem("msm_visit_date", today);
            dailyVisitors = 1; // Langsung dihitung 1 untuk pengunjung pertama hari ini
            localStorage.setItem("msm_daily_visitors", dailyVisitors);
            
            // Hapus session storage agar pengunjung baru di hari ini terhitung kembali
            sessionStorage.removeItem("has_visited_today");
        } else {
            // Jika masih hari yang sama dan ini tab/sesi baru browser
            if (!sessionStorage.getItem("has_visited_today")) {
                dailyVisitors += 1; // Tambah 1 pengunjung
                sessionStorage.setItem("has_visited_today", "true");
                localStorage.setItem("msm_daily_visitors", dailyVisitors);
            }
        }

        // Ubah atribut data-target HTML secara otomatis sesuai hitungan harian
        visitorCounterEl.setAttribute('data-target', dailyVisitors);
    }

    // 2. Animasi Counter (Angka Bergerak)
    const counters = document.querySelectorAll('.counter');
    if (counters.length === 0) return;

    let hasAnimated = false;

    function runCounter() {
        counters.forEach(counter => {
            const target = +counter.getAttribute('data-target') || 0;
            const duration = 2000; // 2 detik
            const stepTime = 25;   // Kecepatan update ms
            const steps = duration / stepTime;
            const increment = target / steps;
            
            let current = 0;

            const timer = setInterval(() => {
                current += increment;
                if (current >= target) {
                    counter.innerText = target.toLocaleString('id-ID');
                    clearInterval(timer);
                } else {
                    counter.innerText = Math.ceil(current).toLocaleString('id-ID');
                }
            }, stepTime);
        });
    }

    // Deteksi saat section statistik masuk ke area layar (Viewport)
    const statsSection = document.querySelector('.stats-section');
    if (statsSection) {
        const observer = new IntersectionObserver((entries) => {
            entries.forEach(entry => {
                if (entry.isIntersecting && !hasAnimated) {
                    runCounter();
                    hasAnimated = true;
                }
            });
        }, { threshold: 0.3 });

        observer.observe(statsSection);
    }
});


document.getElementById("floatingWA").addEventListener("click", function(e) {
    e.preventDefault();
    const nomorAdmin = "6281298801827";
    
    // Pesan dengan emoji aman menggunakan String.fromCodePoint
    const pesan = [
        "Halo Admin PT. Asyrof Fadel Ali | MSM ASYROF ",
        String.fromCodePoint(0x1F44B),
        ". Saya ingin berkonsultasi mengenai informasi penyewaan bus pariwisata ",
        String.fromCodePoint(0x1F68C),
        ". Terima kasih ",
        String.fromCodePoint(0x1F64F, 0x1F64F),
        "."
    ].join("");

    const waURL = "https://api.whatsapp.com/send?phone=" + nomorAdmin + "&text=" + encodeURIComponent(pesan);
    window.open(waURL, "_blank");
});
