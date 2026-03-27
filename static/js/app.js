const STORAGE_KEY = "pulseplan.app.v1";
const QUOTES = [
    "Keep the next promise small enough to keep.",
    "A calm plan makes focused work feel lighter.",
    "The day improves when your priorities are visible.",
    "Consistency is easiest when the system feels kind.",
    "Momentum grows when your wins are easy to notice.",
];

const charts = {};
const state = {
    activeView: "dashboard",
    plannerDate: todayISO(),
    calendarDate: new Date(),
    habitSearch: "",
    habitCategory: "all",
    taskSearch: "",
    taskCategory: "all",
    taskStatus: "all",
    editingHabitId: null,
    editingTaskId: null,
    editingRoutineId: null,
    editingGoalId: null,
};

const db = loadData();

document.addEventListener("DOMContentLoaded", () => {
    bindStaticEvents();
    applySettings();
    render();
});

function loadData() {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) return JSON.parse(saved);
    return demoData();
}

function saveData() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
}

function demoData() {
    const today = new Date();
    const iso = formatDate(today);
    const tomorrow = formatDate(addDays(today, 1));
    return {
        lastId: 30,
        settings: {
            theme: "dark",
            accent: "#ff7a45",
            density: "comfortable",
            startOfWeek: 1,
            motivationStyle: "balanced",
            reminderTime: "08:00",
            remindersEnabled: true,
        },
        habits: [
            habitSeed(1, "Morning movement", "Wellness", "MV", "daily", [], 1, "time", 20, "min", todayMinus(10)),
            habitSeed(2, "Read intentionally", "Growth", "RD", "weekdays", [1, 2, 3, 4, 5], 1, "time", 15, "min", todayMinus(14)),
            habitSeed(3, "Drink water", "Health", "H2", "daily", [], 1, "quantity", 8, "glasses", todayMinus(8)),
        ],
        tasks: [
            taskSeed(4, "Review today and choose top 3", "Planning", "high", iso, "08:30", "morning", false, 1),
            taskSeed(5, "Complete one focused 60-minute session", "Focus", "high", iso, "10:00", "morning", false, 2),
            taskSeed(6, "Answer important messages", "Admin", "medium", iso, "14:00", "afternoon", false, 1),
            taskSeed(7, "Plan tomorrow before signing off", "Planning", "medium", tomorrow, "18:00", "evening", false, 1),
        ],
        routines: [
            routineSeed(8, "Morning reset", "morning", "A low-friction start that creates momentum.", [
                stepSeed(9, "Hydrate and stretch", 10),
                stepSeed(10, "Review top priorities", 5),
                stepSeed(11, "Start deep work block", 60),
            ]),
            routineSeed(12, "Evening shutdown", "evening", "Close the day with intention and set up tomorrow.", [
                stepSeed(13, "Tidy workspace", 10),
                stepSeed(14, "Reflect in journal", 5),
                stepSeed(15, "Plan tomorrow", 10),
            ]),
        ],
        goals: [
            {
                id: 16,
                title: "Build a calmer, more consistent week",
                category: "Lifestyle",
                targetValue: 100,
                currentValue: 42,
                unit: "%",
                deadline: formatDate(addDays(today, 45)),
                description: "Use habits, focused tasks, and routines to make weekdays feel deliberate instead of reactive.",
                mainGoal: true,
                milestones: [
                    { id: 17, title: "Complete five strong mornings", completed: true },
                    { id: 18, title: "Plan tomorrow before 9pm", completed: false },
                    { id: 19, title: "Reach 80% weekly habit score", completed: false },
                ],
            },
        ],
        journal: {
            [iso]: { mood: "steady", content: "A clear morning plan makes the rest of the day easier." },
        },
    };
}

function habitSeed(id, name, category, icon, frequencyType, weekdays, intervalDays, targetType, targetValue, unit, startDate) {
    const history = {};
    for (let i = 1; i <= 8; i += 1) {
        const day = todayMinus(i);
        if (Math.random() > 0.24) history[day] = { value: targetValue, completed: true };
    }
    return { id, name, category, icon, color: "#ff7a45", frequencyType, weekdays, intervalDays, targetType, targetValue, unit, notes: "", startDate, history };
}

function taskSeed(id, title, category, priority, dueDate, dueTime, segment, completed, order) {
    return { id, title, description: "", category, priority, dueDate, dueTime, segment, completed, goalId: null, order };
}

function routineSeed(id, name, category, description, steps) {
    return { id, name, category, color: "#22c3ff", description, steps };
}

function stepSeed(id, title, duration) {
    return { id, title, duration, history: {} };
}

function bindStaticEvents() {
    document.querySelectorAll("[data-view-target]").forEach((button) => {
        button.addEventListener("click", () => switchView(button.dataset.viewTarget));
    });
    document.querySelectorAll("[data-open-modal]").forEach((button) => {
        button.addEventListener("click", () => {
            if (button.dataset.openModal === "focus") openFocusMode();
            if (button.dataset.openModal === "habit") switchView("habits");
            if (button.dataset.openModal === "task") switchView("planner");
        });
    });
    document.querySelectorAll("[data-close-modal]").forEach((button) => button.addEventListener("click", closeModal));
    document.getElementById("plannerDate").addEventListener("change", (event) => { state.plannerDate = event.target.value; renderPlanner(); });
    document.getElementById("prevDayButton").addEventListener("click", () => changePlannerDay(-1));
    document.getElementById("nextDayButton").addEventListener("click", () => changePlannerDay(1));
    document.getElementById("calendarPrev").addEventListener("click", () => changeCalendarMonth(-1));
    document.getElementById("calendarNext").addEventListener("click", () => changeCalendarMonth(1));
    document.getElementById("calendarToday").addEventListener("click", () => { state.calendarDate = new Date(); renderCalendar(); });
    document.getElementById("habitSearch").addEventListener("input", (event) => { state.habitSearch = event.target.value; renderHabits(); });
    document.getElementById("habitFilterCategory").addEventListener("change", (event) => { state.habitCategory = event.target.value; renderHabits(); });
    document.getElementById("taskSearch").addEventListener("input", (event) => { state.taskSearch = event.target.value; renderPlanner(); });
    document.getElementById("taskFilterCategory").addEventListener("change", (event) => { state.taskCategory = event.target.value; renderPlanner(); });
    document.getElementById("taskFilterStatus").addEventListener("change", (event) => { state.taskStatus = event.target.value; renderPlanner(); });
    document.getElementById("carryForwardButton").addEventListener("click", carryForwardTasks);
    document.getElementById("exportDataButton").addEventListener("click", exportData);
    document.getElementById("importDataInput").addEventListener("change", importData);
    document.getElementById("resetDemoButton").addEventListener("click", () => {
        const fresh = demoData();
        Object.keys(db).forEach((key) => delete db[key]);
        Object.assign(db, fresh);
        saveData();
        applySettings();
        render();
        toast("Demo workspace restored.");
    });
}

function render() {
    document.body.dataset.theme = db.settings.theme;
    document.body.dataset.density = db.settings.density;
    document.body.style.setProperty("--accent", db.settings.accent);
    document.body.style.setProperty("--accent-soft", `${hexToRgba(db.settings.accent, 0.14)}`);
    document.getElementById("sidebarDate").textContent = formatLongDate(new Date());
    document.getElementById("sidebarQuote").textContent = QUOTES[(new Date()).getDate() % QUOTES.length];
    document.getElementById("viewTitle").textContent = titleCase(state.activeView);
    renderDashboard();
    renderHabits();
    renderPlanner();
    renderRoutines();
    renderCalendar();
    renderStats();
    renderGoals();
    renderSettings();
}

function switchView(view) {
    state.activeView = view;
    document.querySelectorAll(".view").forEach((node) => node.classList.toggle("active", node.dataset.view === view));
    document.querySelectorAll(".nav-link").forEach((node) => node.classList.toggle("active", node.dataset.viewTarget === view));
    document.getElementById("viewTitle").textContent = titleCase(view);
}

function renderDashboard() {
    const today = todayISO();
    const dueHabits = db.habits.filter((habit) => isHabitDue(habit, today));
    const completedHabits = dueHabits.filter((habit) => getHabitEntry(habit, today)?.completed).length;
    const todayTasks = db.tasks.filter((task) => task.dueDate === today);
    const completedTasks = todayTasks.filter((task) => task.completed).length;
    const productivityScore = Math.round((percent(completedHabits, dueHabits.length) * 0.55) + (percent(completedTasks, todayTasks.length) * 0.45));
    document.getElementById("greetingTitle").textContent = greeting();
    document.getElementById("greetingSummary").textContent = `${completedHabits}/${dueHabits.length || 0} habits and ${completedTasks}/${todayTasks.length || 0} tasks completed.`;
    document.getElementById("heroMetrics").innerHTML = [
        metricHTML("Productivity score", `${productivityScore}%`),
        metricHTML("Habit streak leader", topHabitStreak().name),
        metricHTML("Planned today", `${todayTasks.length} tasks`),
        metricHTML("Weekly consistency", `${weeklyConsistency()}%`),
    ].join("");
    const mainGoal = db.goals.find((goal) => goal.mainGoal) || db.goals[0];
    document.getElementById("mainGoalCard").innerHTML = mainGoal ? goalMiniCard(mainGoal) : `<p class="list-empty">Add a goal to connect daily effort to long-term progress.</p>`;
    document.getElementById("todayOverview").innerHTML = panelList("Today summary", [
        summaryLine("Habits completed", `${completedHabits} / ${dueHabits.length || 0}`),
        summaryLine("Tasks completed", `${completedTasks} / ${todayTasks.length || 0}`),
        summaryLine("Best streak", `${topHabitStreak().streak} days`),
        summaryLine("Reminder", `${db.settings.remindersEnabled ? db.settings.reminderTime : "Off"}`),
    ].join(""));
    document.getElementById("focusSection").innerHTML = `<div class="panel-header"><div><span class="eyebrow">Focus</span><h3>Top priorities</h3></div></div>${focusTasksHTML(todayTasks)}`;
    document.getElementById("upcomingSection").innerHTML = `<div class="panel-header"><div><span class="eyebrow">Upcoming</span><h3>Coming next</h3></div></div>${upcomingTasksHTML()}`;
    document.getElementById("routineSection").innerHTML = `<div class="panel-header"><div><span class="eyebrow">Routines</span><h3>Consistency blocks</h3></div></div>${db.routines.map((routine) => routineSummaryHTML(routine)).join("")}`;
    document.getElementById("journalSection").innerHTML = dashboardJournalHTML(today);
    document.getElementById("journalForm")?.addEventListener("submit", saveJournalFromDashboard);
    const trends = last7Days();
    renderLineChart("dashboardTrendChart", trends.labels, [
        { label: "Habits", data: trends.habit, color: db.settings.accent },
        { label: "Tasks", data: trends.task, color: "#22c3ff" },
    ]);
}

function renderHabits() {
    document.getElementById("habitFilterCategory").innerHTML = categoryOptions(db.habits.map((habit) => habit.category), state.habitCategory, "All categories");
    document.getElementById("habitStats").innerHTML = [
        metricHTML("Due today", `${db.habits.filter((habit) => isHabitDue(habit, todayISO())).length}`),
        metricHTML("Completed today", `${db.habits.filter((habit) => getHabitEntry(habit, todayISO())?.completed).length}`),
        metricHTML("Best habit", topHabitStreak().name),
        metricHTML("Attention needed", lowestHabit().name),
    ].join("");
    renderHabitForm();
    const habits = db.habits.filter((habit) => habit.name.toLowerCase().includes(state.habitSearch.toLowerCase()) && (state.habitCategory === "all" || habit.category === state.habitCategory));
    document.getElementById("habitBoard").innerHTML = habits.map(habitCardHTML).join("") || `<div class="panel"><p class="list-empty">No habits match those filters yet.</p></div>`;
    document.querySelectorAll("[data-toggle-habit]").forEach((button) => button.addEventListener("click", () => toggleHabit(Number(button.dataset.toggleHabit))));
    document.querySelectorAll("[data-edit-habit]").forEach((button) => button.addEventListener("click", () => { state.editingHabitId = Number(button.dataset.editHabit); renderHabitForm(); switchView("habits"); }));
    document.querySelectorAll("[data-delete-habit]").forEach((button) => button.addEventListener("click", () => removeItem(db.habits, Number(button.dataset.deleteHabit), "Habit deleted.")));
}

function renderPlanner() {
    document.getElementById("plannerDate").value = state.plannerDate;
    document.getElementById("taskFilterCategory").innerHTML = categoryOptions(db.tasks.map((task) => task.category), state.taskCategory, "All categories");
    renderTaskForm();
    const tasks = filteredTasks();
    const grouped = ["morning", "afternoon", "evening", "anytime"].map((segment) => ({ segment, items: tasks.filter((task) => task.segment === segment) }));
    document.getElementById("plannerStats").innerHTML = [
        metricHTML("Today progress", `${percent(tasks.filter((task) => task.completed).length, tasks.length)}%`),
        metricHTML("Open tasks", `${tasks.filter((task) => !task.completed).length}`),
        metricHTML("Overdue", `${db.tasks.filter((task) => !task.completed && task.dueDate < todayISO()).length}`),
        metricHTML("Main priority", topTaskLabel(tasks)),
    ].join("");
    document.getElementById("plannerBoard").innerHTML = grouped.map(plannerLaneHTML).join("");
    bindPlannerLaneEvents();
    document.getElementById("overdueList").innerHTML = overdueTasksHTML();
}

function renderRoutines() {
    document.getElementById("routineStats").innerHTML = [
        metricHTML("Routines", `${db.routines.length}`),
        metricHTML("Steps today", `${routineStepCompletionsToday()}`),
        metricHTML("Morning progress", `${routineCategoryPercent("morning")}%`),
        metricHTML("Evening progress", `${routineCategoryPercent("evening")}%`),
    ].join("");
    renderRoutineForm();
    document.getElementById("routineBoard").innerHTML = db.routines.map(routineCardHTML).join("") || `<div class="panel"><p class="list-empty">Create your first routine to guide repeatable mornings or evenings.</p></div>`;
    document.querySelectorAll("[data-toggle-step]").forEach((button) => button.addEventListener("click", () => toggleRoutineStep(Number(button.dataset.toggleStep))));
    document.querySelectorAll("[data-add-step]").forEach((button) => button.addEventListener("click", () => addRoutineStep(Number(button.dataset.addStep))));
    document.querySelectorAll("[data-edit-routine]").forEach((button) => { button.addEventListener("click", () => { state.editingRoutineId = Number(button.dataset.editRoutine); renderRoutineForm(); }); });
    document.querySelectorAll("[data-delete-routine]").forEach((button) => button.addEventListener("click", () => removeItem(db.routines, Number(button.dataset.deleteRoutine), "Routine deleted.")));
}
function renderCalendar() {
    const base = new Date(state.calendarDate);
    const month = base.getMonth();
    const year = base.getFullYear();
    document.getElementById("calendarLabel").textContent = base.toLocaleDateString(undefined, { month: "long", year: "numeric" });
    const first = new Date(year, month, 1);
    const start = addDays(first, -((first.getDay() + 6) % 7));
    const days = Array.from({ length: 42 }, (_, index) => addDays(start, index));
    document.getElementById("calendarGrid").innerHTML = days.map((day) => calendarDayHTML(day, month)).join("");
    document.querySelectorAll("[data-calendar-date]").forEach((button) => button.addEventListener("click", () => { state.plannerDate = button.dataset.calendarDate; renderCalendarDetails(button.dataset.calendarDate); switchView("calendar"); }));
    renderCalendarDetails(state.plannerDate);
}

function renderCalendarDetails(selectedDate) {
    const tasks = db.tasks.filter((task) => task.dueDate === selectedDate);
    const habits = db.habits.filter((habit) => isHabitDue(habit, selectedDate));
    document.getElementById("calendarDetails").innerHTML = `
        <span class="eyebrow">Selected day</span>
        <h3>${formatLongDate(parseISODate(selectedDate))}</h3>
        <div class="stack">
            ${panelList("Habits", habits.length ? habits.map((habit) => summaryLine(habit.name, getHabitEntry(habit, selectedDate)?.completed ? "Done" : "Due")).join("") : `<p class="list-empty">No scheduled habits.</p>`)}
            ${panelList("Tasks", tasks.length ? tasks.map((task) => summaryLine(task.title, task.completed ? "Done" : task.segment)).join("") : `<p class="list-empty">Nothing planned here yet.</p>`)}
        </div>`;
}

function renderStats() {
    const trends = analytics();
    document.getElementById("analyticsSummary").innerHTML = [
        metricHTML("Habit completion", `${trends.habitAverage}%`),
        metricHTML("Task completion", `${trends.taskAverage}%`),
        metricHTML("Productivity score", `${trends.productivityAverage}%`),
        metricHTML("Best streak", `${topHabitStreak().streak} days`),
    ].join("");
    renderLineChart("performanceChart", trends.labels, [
        { label: "Habits", data: trends.habitTrend, color: db.settings.accent },
        { label: "Tasks", data: trends.taskTrend, color: "#22c3ff" },
    ]);
    renderDoughnutChart("priorityChart", ["High", "Medium", "Low"], [countPriority("high"), countPriority("medium"), countPriority("low")]);
    document.getElementById("heatmap").innerHTML = trends.heatmap.map((item) => `<div class="heatmap-cell" style="background:${heatColor(item.score)}" title="${item.label}: ${item.score}%"></div>`).join("");
    document.getElementById("insightList").innerHTML = [
        insightCard(topHabitStreak().name, `${topHabitStreak().streak}-day streak`),
        insightCard(lowestHabit().name, `${lowestHabit().rate}% 30-day rate`),
        insightCard(topTaskCategory(), "Most active task category"),
        insightCard(`${countOverdue()} overdue`, "Tasks needing attention"),
    ].join("");
}

function renderGoals() {
    renderGoalForm();
    document.getElementById("goalBoard").innerHTML = db.goals.map(goalCardHTML).join("") || `<div class="panel"><p class="list-empty">Goals give your daily work a destination.</p></div>`;
    document.querySelectorAll("[data-toggle-milestone]").forEach((button) => button.addEventListener("click", () => toggleMilestone(Number(button.dataset.toggleMilestone))));
    document.querySelectorAll("[data-edit-goal]").forEach((button) => button.addEventListener("click", () => { state.editingGoalId = Number(button.dataset.editGoal); renderGoalForm(); }));
    document.querySelectorAll("[data-delete-goal]").forEach((button) => button.addEventListener("click", () => removeItem(db.goals, Number(button.dataset.deleteGoal), "Goal deleted.")));
    document.querySelectorAll("[data-add-milestone]").forEach((button) => button.addEventListener("click", () => addMilestone(Number(button.dataset.addMilestone))));
}

function renderSettings() {
    const form = document.getElementById("settingsForm");
    form.innerHTML = `
        ${field("Theme", `<select name="theme"><option value="light">Light</option><option value="dark">Dark</option></select>`)}
        ${field("Accent colour", `<input name="accent" type="color" value="${db.settings.accent}">`)}
        ${field("Density", `<select name="density"><option value="comfortable">Comfortable</option><option value="compact">Compact</option></select>`)}
        ${field("Start of week", `<select name="startOfWeek"><option value="1">Monday</option><option value="0">Sunday</option></select>`)}
        ${field("Motivation style", `<select name="motivationStyle"><option value="balanced">Balanced</option><option value="gentle">Gentle</option><option value="direct">Direct</option></select>`)}
        ${field("Reminder time", `<input name="reminderTime" type="time" value="${db.settings.reminderTime}">`)}
        ${field("Reminders", `<select name="remindersEnabled"><option value="true">Enabled</option><option value="false">Disabled</option></select>`)}
        <button class="primary-button" type="submit">Save preferences</button>`;
    setFormValues(form, { ...db.settings, startOfWeek: String(db.settings.startOfWeek), remindersEnabled: String(db.settings.remindersEnabled) });
    form.onsubmit = (event) => {
        event.preventDefault();
        const formData = new FormData(form);
        db.settings.theme = formData.get("theme");
        db.settings.accent = formData.get("accent");
        db.settings.density = formData.get("density");
        db.settings.startOfWeek = Number(formData.get("startOfWeek"));
        db.settings.motivationStyle = formData.get("motivationStyle");
        db.settings.reminderTime = formData.get("reminderTime");
        db.settings.remindersEnabled = formData.get("remindersEnabled") === "true";
        saveData();
        applySettings();
        render();
        toast("Preferences updated.");
    };
}

function renderHabitForm() {
    const habit = db.habits.find((item) => item.id === state.editingHabitId);
    const form = document.getElementById("habitForm");
    form.innerHTML = `
        ${field("Name", `<input name="name" required>`)}
        ${field("Category", `<input name="category" placeholder="Wellness, Health, Learning">`)}
        ${field("Icon", `<input name="icon" maxlength="3" placeholder="MV">`)}
        ${field("Frequency", `<select name="frequencyType"><option value="daily">Daily</option><option value="weekdays">Specific weekdays</option><option value="interval">Custom interval</option></select>`)}
        ${field("Weekdays", weekdayCheckboxes(habit?.weekdays || []))}
        ${field("Interval days", `<input name="intervalDays" type="number" min="1" value="${habit?.intervalDays || 1}">`)}
        ${field("Target type", `<select name="targetType"><option value="yesNo">Yes / No</option><option value="quantity">Quantity</option><option value="time">Time</option></select>`)}
        ${field("Target value", `<input name="targetValue" type="number" min="1" value="${habit?.targetValue || 1}">`)}
        ${field("Unit", `<input name="unit" placeholder="min, pages, glasses">`)}
        ${field("Start date", `<input name="startDate" type="date" value="${habit?.startDate || todayISO()}">`)}
        ${field("Notes", `<textarea name="notes"></textarea>`)}
        <button class="primary-button" type="submit">${habit ? "Update habit" : "Create habit"}</button>`;
    if (habit) {
        setFormValues(form, { ...habit, targetType: normalizeHabitTarget(habit.targetType), intervalDays: String(habit.intervalDays), targetValue: String(habit.targetValue) });
        form.querySelectorAll("input[name='weekdays']").forEach((checkbox) => {
            checkbox.checked = habit.weekdays.includes(Number(checkbox.value));
        });
    }
    form.onsubmit = (event) => {
        event.preventDefault();
        const formData = new FormData(form);
        const payload = {
            id: habit?.id || nextId(),
            name: formData.get("name").trim(),
            category: formData.get("category").trim() || "General",
            icon: formData.get("icon").trim() || "+",
            color: db.settings.accent,
            frequencyType: formData.get("frequencyType"),
            weekdays: formData.getAll("weekdays").map(Number),
            intervalDays: Number(formData.get("intervalDays")) || 1,
            targetType: denormalizeHabitTarget(formData.get("targetType")),
            targetValue: Number(formData.get("targetValue")) || 1,
            unit: formData.get("unit").trim(),
            startDate: formData.get("startDate"),
            notes: formData.get("notes").trim(),
            history: habit?.history || {},
        };
        upsert(db.habits, payload);
        state.editingHabitId = null;
        saveData();
        renderHabits();
        renderDashboard();
        renderStats();
        toast(habit ? "Habit updated." : "Habit created.");
    };
}

function renderTaskForm() {
    const task = db.tasks.find((item) => item.id === state.editingTaskId);
    const form = document.getElementById("taskForm");
    form.innerHTML = `
        ${field("Task", `<input name="title" required>`)}
        ${field("Category", `<input name="category" placeholder="Planning, Focus, Admin">`)}
        ${field("Priority", `<select name="priority"><option value="low">Low</option><option value="medium">Medium</option><option value="high">High</option></select>`)}
        ${field("Date", `<input name="dueDate" type="date" value="${task?.dueDate || state.plannerDate}">`)}
        ${field("Time", `<input name="dueTime" type="time" value="${task?.dueTime || ""}">`)}
        ${field("Segment", `<select name="segment"><option value="morning">Morning</option><option value="afternoon">Afternoon</option><option value="evening">Evening</option><option value="anytime">Anytime</option></select>`)}
        ${field("Goal", goalSelect(task?.goalId))}
        ${field("Notes", `<textarea name="description"></textarea>`)}
        <button class="primary-button" type="submit">${task ? "Update task" : "Create task"}</button>`;
    if (task) setFormValues(form, task);
    form.onsubmit = (event) => {
        event.preventDefault();
        const data = new FormData(form);
        const laneCount = db.tasks.filter((item) => item.dueDate === data.get("dueDate") && item.segment === data.get("segment")).length;
        upsert(db.tasks, {
            id: task?.id || nextId(),
            title: data.get("title").trim(),
            description: data.get("description").trim(),
            category: data.get("category").trim() || "General",
            priority: data.get("priority"),
            dueDate: data.get("dueDate"),
            dueTime: data.get("dueTime"),
            segment: data.get("segment"),
            goalId: Number(data.get("goalId")) || null,
            completed: task?.completed || false,
            order: task?.order || laneCount + 1,
        });
        state.editingTaskId = null;
        saveData();
        renderPlanner();
        renderDashboard();
        renderStats();
        toast(task ? "Task updated." : "Task created.");
    };
}

function renderRoutineForm() {
    const routine = db.routines.find((item) => item.id === state.editingRoutineId);
    const form = document.getElementById("routineForm");
    form.innerHTML = `
        ${field("Routine name", `<input name="name" required>`)}
        ${field("Category", `<select name="category"><option value="morning">Morning</option><option value="evening">Evening</option><option value="custom">Custom</option></select>`)}
        ${field("Description", `<textarea name="description"></textarea>`)}
        <button class="primary-button" type="submit">${routine ? "Update routine" : "Create routine"}</button>`;
    if (routine) setFormValues(form, routine);
    form.onsubmit = (event) => {
        event.preventDefault();
        const data = new FormData(form);
        upsert(db.routines, { id: routine?.id || nextId(), name: data.get("name").trim(), category: data.get("category"), description: data.get("description").trim(), color: db.settings.accent, steps: routine?.steps || [] });
        state.editingRoutineId = null;
        saveData();
        renderRoutines();
        renderDashboard();
        toast(routine ? "Routine updated." : "Routine created.");
    };
}

function renderGoalForm() {
    const goal = db.goals.find((item) => item.id === state.editingGoalId);
    const form = document.getElementById("goalForm");
    form.innerHTML = `
        ${field("Goal title", `<input name="title" required>`)}
        ${field("Category", `<input name="category">`)}
        ${field("Target value", `<input name="targetValue" type="number" min="1">`)}
        ${field("Current progress", `<input name="currentValue" type="number" min="0">`)}
        ${field("Unit", `<input name="unit">`)}
        ${field("Deadline", `<input name="deadline" type="date">`)}
        ${field("Description", `<textarea name="description"></textarea>`)}
        ${field("Main goal", `<select name="mainGoal"><option value="false">No</option><option value="true">Yes</option></select>`)}
        <button class="primary-button" type="submit">${goal ? "Update goal" : "Create goal"}</button>`;
    if (goal) setFormValues(form, { ...goal, mainGoal: String(goal.mainGoal), targetValue: String(goal.targetValue), currentValue: String(goal.currentValue) });
    form.onsubmit = (event) => {
        event.preventDefault();
        const data = new FormData(form);
        if (data.get("mainGoal") === "true") db.goals.forEach((item) => { item.mainGoal = false; });
        upsert(db.goals, { id: goal?.id || nextId(), title: data.get("title").trim(), category: data.get("category").trim() || "General", targetValue: Number(data.get("targetValue")) || 100, currentValue: Number(data.get("currentValue")) || 0, unit: data.get("unit").trim() || "%", deadline: data.get("deadline"), description: data.get("description").trim(), mainGoal: data.get("mainGoal") === "true", milestones: goal?.milestones || [] });
        state.editingGoalId = null;
        saveData();
        renderGoals();
        renderDashboard();
        toast(goal ? "Goal updated." : "Goal created.");
    };
}
function toggleHabit(id) {
    const habit = db.habits.find((item) => item.id === id);
    const current = getHabitEntry(habit, todayISO());
    if (current?.completed) delete habit.history[todayISO()];
    else habit.history[todayISO()] = { value: habit.targetValue, completed: true };
    saveData();
    renderHabits();
    renderDashboard();
    renderStats();
    celebrate(`[data-habit-card="${id}"]`);
}

function toggleTask(id) {
    const task = db.tasks.find((item) => item.id === id);
    task.completed = !task.completed;
    saveData();
    renderPlanner();
    renderDashboard();
    renderStats();
    celebrate(`[data-task-card="${id}"]`);
}

function toggleRoutineStep(stepId) {
    db.routines.forEach((routine) => {
        routine.steps.forEach((step) => {
            if (step.id === stepId) {
                if (step.history[todayISO()]) delete step.history[todayISO()];
                else step.history[todayISO()] = true;
            }
        });
    });
    saveData();
    renderRoutines();
    renderDashboard();
    celebrate(`[data-step-row="${stepId}"]`);
}

function toggleMilestone(id) {
    db.goals.forEach((goal) => goal.milestones.forEach((milestone) => { if (milestone.id === id) milestone.completed = !milestone.completed; }));
    saveData();
    renderGoals();
    renderDashboard();
}

function addRoutineStep(routineId) {
    const title = prompt("New step title");
    if (!title) return;
    const routine = db.routines.find((item) => item.id === routineId);
    routine.steps.push({ id: nextId(), title, duration: 10, history: {} });
    saveData();
    renderRoutines();
}

function addMilestone(goalId) {
    const title = prompt("New milestone");
    if (!title) return;
    const goal = db.goals.find((item) => item.id === goalId);
    goal.milestones.push({ id: nextId(), title, completed: false });
    saveData();
    renderGoals();
}

function removeItem(list, id, message) {
    const index = list.findIndex((item) => item.id === id);
    if (index >= 0) list.splice(index, 1);
    saveData();
    render();
    toast(message);
}

function bindPlannerLaneEvents() {
    document.querySelectorAll("[data-toggle-task]").forEach((button) => button.addEventListener("click", () => toggleTask(Number(button.dataset.toggleTask))));
    document.querySelectorAll("[data-edit-task]").forEach((button) => button.addEventListener("click", () => { state.editingTaskId = Number(button.dataset.editTask); renderTaskForm(); }));
    document.querySelectorAll("[data-delete-task]").forEach((button) => button.addEventListener("click", () => removeItem(db.tasks, Number(button.dataset.deleteTask), "Task deleted.")));
    document.querySelectorAll("[data-lane]").forEach((lane) => {
        lane.addEventListener("dragover", (event) => event.preventDefault());
        lane.addEventListener("drop", (event) => {
            event.preventDefault();
            const taskId = Number(event.dataTransfer.getData("text/plain"));
            const task = db.tasks.find((item) => item.id === taskId);
            task.segment = lane.dataset.lane;
            task.dueDate = state.plannerDate;
            saveData();
            renderPlanner();
        });
    });
    document.querySelectorAll("[data-task-card]").forEach((card) => {
        card.draggable = true;
        card.addEventListener("dragstart", (event) => event.dataTransfer.setData("text/plain", card.dataset.taskCard));
    });
}

function saveJournalFromDashboard(event) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    db.journal[todayISO()] = { mood: data.get("mood"), content: data.get("content").trim() };
    saveData();
    toast("Journal saved.");
}

function filteredTasks() {
    return db.tasks
        .filter((task) => task.dueDate === state.plannerDate)
        .filter((task) => task.title.toLowerCase().includes(state.taskSearch.toLowerCase()))
        .filter((task) => state.taskCategory === "all" || task.category === state.taskCategory)
        .filter((task) => state.taskStatus === "all" || (state.taskStatus === "open" ? !task.completed : task.completed))
        .sort((a, b) => a.order - b.order);
}

function isHabitDue(habit, isoDate) {
    if (isoDate < habit.startDate) return false;
    const day = new Date(`${isoDate}T00:00:00`);
    if (habit.frequencyType === "daily") return true;
    if (habit.frequencyType === "weekdays") return habit.weekdays.includes(day.getDay() === 0 ? 7 : day.getDay());
    return daysBetween(habit.startDate, isoDate) % habit.intervalDays === 0;
}

function getHabitEntry(habit, isoDate) {
    return habit.history[isoDate];
}

function habitRate(habit, days = 30) {
    let due = 0;
    let complete = 0;
    for (let i = 0; i < days; i += 1) {
        const day = formatDate(addDays(new Date(), -i));
        if (isHabitDue(habit, day)) {
            due += 1;
            if (getHabitEntry(habit, day)?.completed) complete += 1;
        }
    }
    return percent(complete, due);
}

function habitStreak(habit) {
    let streak = 0;
    for (let i = 0; i < 365; i += 1) {
        const day = formatDate(addDays(new Date(), -i));
        if (!isHabitDue(habit, day)) continue;
        if (getHabitEntry(habit, day)?.completed) streak += 1;
        else break;
    }
    return streak;
}

function topHabitStreak() {
    const top = [...db.habits].sort((a, b) => habitStreak(b) - habitStreak(a))[0];
    return top ? { name: top.name, streak: habitStreak(top) } : { name: "None yet", streak: 0 };
}

function lowestHabit() {
    const lowest = [...db.habits].sort((a, b) => habitRate(a) - habitRate(b))[0];
    return lowest ? { name: lowest.name, rate: habitRate(lowest) } : { name: "None yet", rate: 0 };
}

function weeklyConsistency() {
    const scores = last7Days();
    return Math.round((average(scores.habit) * 0.55) + (average(scores.task) * 0.45));
}

function last7Days() {
    const labels = [];
    const habit = [];
    const task = [];
    for (let i = 6; i >= 0; i -= 1) {
        const day = formatDate(addDays(new Date(), -i));
        const dayHabits = db.habits.filter((item) => isHabitDue(item, day));
        const doneHabits = dayHabits.filter((item) => getHabitEntry(item, day)?.completed).length;
        const dayTasks = db.tasks.filter((item) => item.dueDate === day);
        const doneTasks = dayTasks.filter((item) => item.completed).length;
        labels.push(addDays(new Date(), -i).toLocaleDateString(undefined, { weekday: "short" }));
        habit.push(percent(doneHabits, dayHabits.length));
        task.push(percent(doneTasks, dayTasks.length));
    }
    return { labels, habit, task };
}

function analytics() {
    const labels = [];
    const habitTrend = [];
    const taskTrend = [];
    const heatmap = [];
    for (let i = 29; i >= 0; i -= 1) {
        const day = formatDate(addDays(new Date(), -i));
        const dayHabits = db.habits.filter((habit) => isHabitDue(habit, day));
        const habitDone = dayHabits.filter((habit) => getHabitEntry(habit, day)?.completed).length;
        const dayTasks = db.tasks.filter((task) => task.dueDate === day);
        const taskDone = dayTasks.filter((task) => task.completed).length;
        const habitScore = percent(habitDone, dayHabits.length);
        const taskScore = percent(taskDone, dayTasks.length);
        labels.push(addDays(new Date(), -i).toLocaleDateString(undefined, { month: "short", day: "numeric" }));
        habitTrend.push(habitScore);
        taskTrend.push(taskScore);
        heatmap.push({ label: day, score: Math.round((habitScore * 0.55) + (taskScore * 0.45)) });
    }
    return { labels, habitTrend, taskTrend, heatmap, habitAverage: average(habitTrend), taskAverage: average(taskTrend), productivityAverage: average(heatmap.map((item) => item.score)) };
}

function renderLineChart(id, labels, datasets) {
    if (charts[id]) charts[id].destroy();
    const ctx = document.getElementById(id)?.getContext("2d");
    if (!ctx) return;
    charts[id] = new Chart(ctx, {
        type: "line",
        data: { labels, datasets: datasets.map((item) => ({ label: item.label, data: item.data, borderColor: item.color, backgroundColor: `${item.color}22`, fill: true, tension: 0.35 })) },
        options: chartOptions(),
    });
}

function renderDoughnutChart(id, labels, values) {
    if (charts[id]) charts[id].destroy();
    const ctx = document.getElementById(id)?.getContext("2d");
    if (!ctx) return;
    charts[id] = new Chart(ctx, {
        type: "doughnut",
        data: { labels, datasets: [{ data: values, backgroundColor: ["#ef476f", db.settings.accent, "#22c3ff"] }] },
        options: { plugins: { legend: { labels: { color: cssVar("--text") } } } },
    });
}

function chartOptions() {
    return {
        responsive: true,
        plugins: { legend: { labels: { color: cssVar("--text") } } },
        scales: {
            x: { ticks: { color: cssVar("--text-soft") }, grid: { color: cssVar("--border") } },
            y: { ticks: { color: cssVar("--text-soft") }, grid: { color: cssVar("--border") }, beginAtZero: true, max: 100 },
        },
    };
}

function openFocusMode() {
    const tasks = db.tasks.filter((task) => task.dueDate === state.plannerDate && !task.completed).sort((a, b) => priorityRank(a.priority) - priorityRank(b.priority)).slice(0, 3);
    document.getElementById("focusModalContent").innerHTML = tasks.length ? `<div class="focus-list">${tasks.map((task) => `<div class="task-card"><strong>${escapeHTML(task.title)}</strong><span class="tag">${task.segment}</span><p class="card-subtitle">${escapeHTML(task.description || "Keep this task distraction-free and finishable.")}</p></div>`).join("")}</div>` : `<p class="list-empty">Nothing urgent is open right now. You have breathing room.</p>`;
    document.getElementById("focusModal").classList.remove("hidden");
}

function closeModal() {
    document.getElementById("focusModal").classList.add("hidden");
}

function changePlannerDay(delta) {
    state.plannerDate = formatDate(addDays(parseISODate(state.plannerDate), delta));
    renderPlanner();
}

function changeCalendarMonth(delta) {
    state.calendarDate = new Date(state.calendarDate.getFullYear(), state.calendarDate.getMonth() + delta, 1);
    renderCalendar();
}

function carryForwardTasks() {
    const tomorrow = formatDate(addDays(parseISODate(state.plannerDate), 1));
    db.tasks.filter((task) => task.dueDate === state.plannerDate && !task.completed).forEach((task) => db.tasks.push({ ...task, id: nextId(), dueDate: tomorrow }));
    saveData();
    state.plannerDate = tomorrow;
    renderPlanner();
    toast("Open tasks copied into tomorrow.");
}
function exportData() {
    const blob = new Blob([JSON.stringify(db, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `pulseplan-backup-${todayISO()}.json`;
    link.click();
    URL.revokeObjectURL(url);
}

function importData(event) {
    const file = event.target.files[0];
    if (!file) return;
    file.text().then((text) => {
        const imported = JSON.parse(text);
        Object.keys(db).forEach((key) => delete db[key]);
        Object.assign(db, imported);
        saveData();
        applySettings();
        render();
        toast("Backup imported.");
    });
}

function applySettings() {
    document.body.dataset.theme = db.settings.theme;
    document.body.dataset.density = db.settings.density;
    document.body.style.setProperty("--accent", db.settings.accent);
    document.body.style.setProperty("--accent-soft", hexToRgba(db.settings.accent, 0.14));
}

function metricHTML(label, value) {
    return `<div class="metric-tile"><span class="card-subtitle">${label}</span><strong>${value}</strong></div>`;
}

function habitCardHTML(habit) {
    const entry = getHabitEntry(habit, todayISO());
    const weeklyCells = Array.from({ length: 7 }, (_, index) => {
        const day = formatDate(addDays(new Date(), index - 6));
        const due = isHabitDue(habit, day);
        const done = getHabitEntry(habit, day)?.completed;
        const status = !due ? "skip" : done ? "done" : day < todayISO() ? "missed" : "pending";
        return `<div class="week-cell ${status}">${addDays(new Date(), index - 6).toLocaleDateString(undefined, { weekday: "short" })}</div>`;
    }).join("");
    return `<article class="habit-card" data-habit-card="${habit.id}"><div class="card-topline"><div><strong>${escapeHTML(habit.icon)} ${escapeHTML(habit.name)}</strong><p class="card-subtitle">${escapeHTML(habit.category)} · ${habit.targetValue} ${escapeHTML(habit.unit || "times")}</p></div><button class="task-check" data-toggle-habit="${habit.id}">${entry?.completed ? "OK" : "+"}</button></div><div class="progress-line"><span class="tag">${habitStreak(habit)} day streak</span><span class="mini-pill">${habitRate(habit)}% last 30 days</span></div><div class="week-row">${weeklyCells}</div><div class="task-meta"><button class="chip-button" data-edit-habit="${habit.id}">Edit</button><button class="danger-button" data-delete-habit="${habit.id}">Delete</button></div></article>`;
}

function plannerLaneHTML(group) {
    return `<section class="planner-lane" data-lane="${group.segment}"><div class="panel-header"><h3>${titleCase(group.segment)}</h3><span class="mini-pill">${group.items.length} tasks</span></div>${group.items.map((task) => `<article class="task-card ${task.completed ? "completed" : ""}" data-task-card="${task.id}"><div class="card-topline"><div><strong>${escapeHTML(task.title)}</strong><p class="card-subtitle">${escapeHTML(task.category)}${task.dueTime ? ` · ${task.dueTime}` : ""}</p></div><button class="task-check" data-toggle-task="${task.id}">${task.completed ? "OK" : "+"}</button></div><p class="card-subtitle">${escapeHTML(task.description || "No extra notes yet.")}</p><div class="task-meta"><span class="tag">${task.priority}</span><span class="mini-pill">${task.goalId ? linkedGoalName(task.goalId) : "No goal linked"}</span></div><div class="task-meta"><button class="chip-button" data-edit-task="${task.id}">Edit</button><button class="danger-button" data-delete-task="${task.id}">Delete</button></div></article>`).join("") || `<p class="list-empty">Nothing here yet.</p>`}</section>`;
}

function routineCardHTML(routine) {
    const done = routine.steps.filter((step) => step.history[todayISO()]).length;
    return `<article class="routine-card"><div class="card-topline"><div><strong>${escapeHTML(routine.name)}</strong><p class="card-subtitle">${escapeHTML(routine.description)}</p></div><span class="tag">${done}/${routine.steps.length || 0} today</span></div><div class="progress-track"><div class="progress-fill" style="width:${percent(done, routine.steps.length)}%"></div></div>${routine.steps.map((step) => `<div class="step-row" data-step-row="${step.id}"><span>${escapeHTML(step.title)} · ${step.duration} min</span><button class="task-check" data-toggle-step="${step.id}">${step.history[todayISO()] ? "OK" : "+"}</button></div>`).join("")}<div class="task-meta"><button class="chip-button" data-add-step="${routine.id}">Add step</button><button class="chip-button" data-edit-routine="${routine.id}">Edit</button><button class="danger-button" data-delete-routine="${routine.id}">Delete</button></div></article>`;
}

function goalCardHTML(goal) {
    const milestoneDone = goal.milestones.filter((item) => item.completed).length;
    return `<article class="goal-card"><div class="card-topline"><div><strong>${escapeHTML(goal.title)}</strong><p class="card-subtitle">${escapeHTML(goal.category)}${goal.deadline ? ` · due ${goal.deadline}` : ""}</p></div><span class="tag">${goal.mainGoal ? "Main goal" : "Goal"}</span></div><p class="card-subtitle">${escapeHTML(goal.description || "No description yet.")}</p><div class="progress-track"><div class="progress-fill" style="width:${percent(goal.currentValue, goal.targetValue)}%"></div></div><div class="goal-meta"><span>${goal.currentValue}/${goal.targetValue} ${escapeHTML(goal.unit)}</span><span>${milestoneDone}/${goal.milestones.length} milestones</span></div><div class="milestone-list">${goal.milestones.map((milestone) => `<div class="step-row"><span>${escapeHTML(milestone.title)}</span><button class="task-check" data-toggle-milestone="${milestone.id}">${milestone.completed ? "OK" : "+"}</button></div>`).join("") || `<p class="list-empty">Add a milestone to break this down.</p>`}</div><div class="task-meta"><button class="chip-button" data-add-milestone="${goal.id}">Add milestone</button><button class="chip-button" data-edit-goal="${goal.id}">Edit</button><button class="danger-button" data-delete-goal="${goal.id}">Delete</button></div></article>`;
}

function calendarDayHTML(day, activeMonth) {
    const iso = formatDate(day);
    const habits = db.habits.filter((habit) => isHabitDue(habit, iso));
    const tasks = db.tasks.filter((task) => task.dueDate === iso);
    const score = Math.round((percent(habits.filter((habit) => getHabitEntry(habit, iso)?.completed).length, habits.length) * 0.55) + (percent(tasks.filter((task) => task.completed).length, tasks.length) * 0.45));
    return `<button class="calendar-day ${day.getMonth() !== activeMonth ? "is-other-month" : ""} ${iso === state.plannerDate ? "selected" : ""}" data-calendar-date="${iso}"><strong>${day.getDate()}</strong><div class="stack"><span class="tiny-copy">${habits.length} habits</span><span class="tiny-copy">${tasks.length} tasks</span><span class="tag">${score || 0}%</span></div></button>`;
}

function dashboardJournalHTML(today) {
    const entry = db.journal[today] || { mood: "steady", content: "" };
    return `<div class="panel-header"><div><span class="eyebrow">Journal</span><h3>Today's note</h3></div></div><form id="journalForm" class="form-grid"><label>Mood<select name="mood"><option value="focused">Focused</option><option value="steady">Steady</option><option value="tired">Tired</option><option value="energised">Energised</option></select></label><label>Reflection<textarea name="content">${escapeHTML(entry.content)}</textarea></label><button class="primary-button" type="submit">Save note</button></form>`;
}

function panelList(title, content) {
    return `<div class="panel-header"><div><span class="eyebrow">Snapshot</span><h3>${title}</h3></div></div><div class="stack">${content}</div>`;
}

function summaryLine(label, value) {
    return `<div class="step-row"><span>${label}</span><strong>${value}</strong></div>`;
}

function focusTasksHTML(tasks) {
    const list = [...tasks].filter((task) => !task.completed).sort((a, b) => priorityRank(a.priority) - priorityRank(b.priority)).slice(0, 3);
    return list.length ? list.map((task) => `<div class="task-card"><strong>${escapeHTML(task.title)}</strong><p class="card-subtitle">${task.segment} · ${task.priority}</p></div>`).join("") : `<p class="list-empty">You cleared the priority stack for today.</p>`;
}

function upcomingTasksHTML() {
    const items = [...db.tasks].filter((task) => !task.completed && task.dueDate >= todayISO()).sort((a, b) => a.dueDate.localeCompare(b.dueDate)).slice(0, 5);
    return items.length ? items.map((task) => `<div class="step-row"><span>${escapeHTML(task.title)}</span><strong>${task.dueDate}</strong></div>`).join("") : `<p class="list-empty">No upcoming tasks yet.</p>`;
}

function routineSummaryHTML(routine) {
    const done = routine.steps.filter((step) => step.history[todayISO()]).length;
    return `<div class="step-row"><span>${escapeHTML(routine.name)}</span><strong>${done}/${routine.steps.length || 0}</strong></div>`;
}

function overdueTasksHTML() {
    const items = db.tasks.filter((task) => !task.completed && task.dueDate < todayISO());
    return items.length ? items.map((task) => `<div class="step-row"><span>${escapeHTML(task.title)}</span><strong>${task.dueDate}</strong></div>`).join("") : `<p class="list-empty">No overdue tasks. Nice.</p>`;
}

function goalMiniCard(goal) {
    return `<strong>${escapeHTML(goal.title)}</strong><p class="card-subtitle">${escapeHTML(goal.description || "No description yet.")}</p><div class="progress-track"><div class="progress-fill" style="width:${percent(goal.currentValue, goal.targetValue)}%"></div></div><div class="step-row"><span>${goal.currentValue}/${goal.targetValue} ${escapeHTML(goal.unit)}</span><span>${goal.milestones.filter((item) => item.completed).length}/${goal.milestones.length} milestones</span></div>`;
}

function insightCard(title, text) {
    return `<div class="task-card"><strong>${escapeHTML(title)}</strong><p class="card-subtitle">${escapeHTML(text)}</p></div>`;
}

function field(label, control) {
    return `<label><span>${label}</span>${control}</label>`;
}

function weekdayCheckboxes(selected) {
    return `<div class="toolbar">${[1, 2, 3, 4, 5, 6, 7].map((day) => `<label class="mini-pill"><input type="checkbox" name="weekdays" value="${day}" ${selected.includes(day) ? "checked" : ""}>${["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"][day - 1]}</label>`).join("")}</div>`;
}

function goalSelect(selectedId) {
    return `<select name="goalId"><option value="">No linked goal</option>${db.goals.map((goal) => `<option value="${goal.id}" ${selectedId === goal.id ? "selected" : ""}>${escapeHTML(goal.title)}</option>`).join("")}</select>`;
}

function categoryOptions(values, selected, label) {
    const unique = [...new Set(values.filter(Boolean))];
    return [`<option value="all">${label}</option>`, ...unique.map((value) => `<option value="${escapeHTML(value)}" ${value === selected ? "selected" : ""}>${escapeHTML(value)}</option>`)].join("");
}

function setFormValues(form, values) {
    Object.entries(values).forEach(([key, value]) => {
        const fieldNode = form.elements.namedItem(key);
        if (!fieldNode) return;
        fieldNode.value = value;
    });
}

function upsert(list, item) {
    const index = list.findIndex((entry) => entry.id === item.id);
    if (index >= 0) list[index] = item;
    else list.unshift(item);
}

function nextId() {
    db.lastId += 1;
    return db.lastId;
}

function countPriority(priority) {
    return db.tasks.filter((task) => !task.completed && task.priority === priority).length;
}

function countOverdue() {
    return db.tasks.filter((task) => !task.completed && task.dueDate < todayISO()).length;
}

function topTaskCategory() {
    const counts = {};
    db.tasks.forEach((task) => { counts[task.category] = (counts[task.category] || 0) + 1; });
    return Object.entries(counts).sort((a, b) => b[1] - a[1])[0]?.[0] || "No tasks yet";
}

function linkedGoalName(id) {
    return db.goals.find((goal) => goal.id === id)?.title || "Goal";
}

function routineStepCompletionsToday() {
    return db.routines.reduce((total, routine) => total + routine.steps.filter((step) => step.history[todayISO()]).length, 0);
}

function routineCategoryPercent(category) {
    const routines = db.routines.filter((routine) => routine.category === category);
    const steps = routines.flatMap((routine) => routine.steps);
    return percent(steps.filter((step) => step.history[todayISO()]).length, steps.length);
}

function topTaskLabel(tasks) {
    return [...tasks].sort((a, b) => priorityRank(a.priority) - priorityRank(b.priority))[0]?.title || "Clear";
}

function priorityRank(priority) {
    return { high: 0, medium: 1, low: 2 }[priority] ?? 1;
}

function normalizeHabitTarget(value) {
    return value === "yes_no" ? "yesNo" : value;
}

function denormalizeHabitTarget(value) {
    return value === "yesNo" ? "yes_no" : value;
}

function greeting() {
    const hour = new Date().getHours();
    if (hour < 12) return "Good morning. Let's make today feel deliberate.";
    if (hour < 18) return "Good afternoon. Keep the important work visible.";
    return "Good evening. Finish clean and set up tomorrow.";
}

function todayISO() {
    return formatDate(new Date());
}

function todayMinus(days) {
    return formatDate(addDays(new Date(), -days));
}

function addDays(dateValue, days) {
    const copy = new Date(dateValue);
    copy.setDate(copy.getDate() + days);
    return copy;
}

function formatDate(dateValue) {
    const year = dateValue.getFullYear();
    const month = String(dateValue.getMonth() + 1).padStart(2, "0");
    const day = String(dateValue.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
}

function formatLongDate(dateValue) {
    return dateValue.toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" });
}

function parseISODate(isoDate) {
    const [year, month, day] = isoDate.split("-").map(Number);
    return new Date(year, month - 1, day);
}

function daysBetween(startISO, endISO) {
    return Math.round((parseISODate(endISO) - parseISODate(startISO)) / 86400000);
}

function percent(done, total) {
    return total ? Math.round((done / total) * 100) : 0;
}

function average(values) {
    return values.length ? Math.round(values.reduce((sum, value) => sum + value, 0) / values.length) : 0;
}

function titleCase(text) {
    return text.charAt(0).toUpperCase() + text.slice(1);
}

function cssVar(name) {
    return getComputedStyle(document.body).getPropertyValue(name).trim();
}

function heatColor(score) {
    return `rgba(255, 122, 69, ${Math.max(0.08, score / 100)})`;
}

function hexToRgba(hex, alpha) {
    const value = hex.replace("#", "");
    const bigint = parseInt(value, 16);
    const r = (bigint >> 16) & 255;
    const g = (bigint >> 8) & 255;
    const b = bigint & 255;
    return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function escapeHTML(text) {
    return String(text ?? "").replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char]));
}

function toast(message) {
    const node = document.createElement("div");
    node.className = "toast";
    node.textContent = message;
    document.body.appendChild(node);
    setTimeout(() => node.remove(), 1800);
}

function celebrate(selector) {
    const node = document.querySelector(selector);
    if (!node) return;
    node.classList.add("celebrate");
    setTimeout(() => node.classList.remove("celebrate"), 500);
}

