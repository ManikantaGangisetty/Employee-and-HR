
const API = "/odata/v4/hr";

const state = {
    page: "dashboard",
    rows: [],
    pageNo: 1,
    pageSize: 8,
    search: "",
    departments: [],
    employees: []
};

const modules = {
    employees: {
        title: "Employees",
        singular: "Employee",
        endpoint: "Employees",
        search: [
            "employeeCode",
            "firstName",
            "lastName",
            "email",
            "designation"
        ],
        fields: [
            // ["employeeCode","Employee Code","text",false],
            ["firstName","First Name","text",true],
            ["lastName","Last Name","text",true],
            ["email","Email","email",true],
            ["phone","Phone","tel"],
            ["gender","Gender","select",false,["Male","Female","Other"]],
            ["dateOfBirth","Date of Birth","date"],
            ["joiningDate","Joining Date","date",true],
            ["designation","Designation","text",true],
            ["employmentStatus","Employment Status","select",false,["ACTIVE","INACTIVE","ON_LEAVE"]],
            ["salary","Monthly Salary","number"],
            ["department_ID","Department","select",false,"departments"],
            ["manager_ID","Manager","select",false,"departments"],
            ["address","Address","textarea"],
            ["city","City","text"],
            ["state","State","text"],
            ["postalCode","Postal Code","text"]
        ]
    },

    departments: {
        title: "Departments",
        singular: "Department",
        endpoint: "Departments",
        search: ["departmentCode","departmentName"],
        fields: [
            // ["departmentCode","Department Code","text"],
            ["departmentName","Department Name","text",true],
            ["description","Description","textarea"],
            // ["departmentHead_ID","Department Head","select",false,"employees"]
        ]
    },

    attendance: {
        title: "Attendance",
        singular: "Attendance",
        endpoint: "Attendance",
        search: ["attendanceDate","status"],
        fields: [
            ["employee_ID","Employee","select",true,"employees"],
            ["attendanceDate","Attendance Date","date",true],
            ["checkIn","Check In","time"],
            ["checkOut","Check Out","time"],
            ["status","Status","select",false,["PRESENT","ABSENT","HALF_DAY","WORK_FROM_HOME"]],
            ["remarks","Remarks","textarea"]
        ]
    },

    leaves: {
        title: "Leave Requests",
        singular: "Leave Request",
        endpoint: "LeaveRequests",
        search: ["leaveType","status","reason"],
        fields: [
            ["employee_ID","Employee","select",true,"employees"],
            ["leaveType","Leave Type","select",true,["ANNUAL","SICK","CASUAL","MATERNITY","PATERNITY","UNPAID"]],
            ["fromDate","From Date","date",true],
            ["toDate","To Date","date",true],
            ["reason","Reason","textarea",true]
        ]
    },

    balances: {
        title: "Leave Balances",
        singular: "Leave Balance",
        endpoint: "LeaveBalances",
        search: ["year"],
        fields: [
            ["employee_ID","Employee","select",true,"employees"],
            ["year","Year","number",true],
            ["annualAllocation","Annual Allocation","number"],
            ["usedDays","Used Days","number"]
        ]
    },

    payroll: {
        title: "Payroll",
        singular: "Payroll Record",
        endpoint: "Payroll",
        search: ["salaryMonth","paymentStatus"],
        fields: [
            ["employee_ID","Employee","select",true,"employees"],
            ["salaryMonth","Salary Month","month",true],
            ["basicSalary","Basic Salary","number",true],
            ["allowances","Allowances","number"],
            ["deductions","Deductions","number"],
            ["paymentStatus","Payment Status","select",false,["PENDING","PAID","ON_HOLD"]],
            ["paymentDate","Payment Date","date"]
        ]
    },

    history: {
        title: "Approval History",
        singular: "Approval Record",
        endpoint: "ApprovalHistory",
        search: ["entityName","action","actionBy"],
        readOnly: true,
        fields: []
    }
};

const $ = id => document.getElementById(id);

const esc = value =>
    String(value ?? "").replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    }[char]));

const money = value =>
    new Intl.NumberFormat("en-IN", {
        style: "currency",
        currency: "INR"
    }).format(Number(value || 0));

const dateText = value =>
    value ? String(value).slice(0,10) : "—";

const employeeName = employee =>
    employee
        ? `${employee.firstName || ""} ${employee.lastName || ""}`.trim()
        : "—";

async function api(path, options = {}) {

    const response = await fetch(`${API}/${path}`, {
        headers: {
            "Content-Type": "application/json",
            ...(options.headers || {})
        },
        ...options
    });

    const body =
        response.status === 204
            ? null
            : await response.json().catch(() => null);

    if (!response.ok) {
        throw new Error(
            body?.error?.message ||
            `Request failed: ${response.status}`
        );
    }

    return body;
}

function toast(message, error = false) {

    const element = document.createElement("div");

    element.className =
        `toast ${error ? "error" : ""}`;

    element.textContent = message;

    $("toastContainer").appendChild(element);

    setTimeout(() => element.remove(), 3000);
}

function heading(title, subtitle, action = "") {

    return `
        <div class="page-heading">
            <div>
                <div class="eyebrow">
                    EMPLOYEE / HR WORKSPACE
                </div>
                <h1>${title}</h1>
                <p>${subtitle}</p>
            </div>
            ${action}
        </div>
    `;
}

async function loadDropdowns() {

    const [departments, employees] = await Promise.all([
        api("Departments?$select=ID,departmentCode,departmentName"),
        api("Employees?$select=ID,employeeCode,firstName,lastName")
    ]);

    state.departments = departments.value || [];
    state.employees = employees.value || [];
}

function employeeOptions() {

    return state.employees.map(employee => [
        employee.ID,
        `${employee.employeeCode} - ${employeeName(employee)}`
    ]);
}

function departmentOptions() {

    return state.departments.map(department => [
        department.ID,
        `${department.departmentCode} - ${department.departmentName}`
    ]);
}

function fieldOptions(field) {

    const source = field[4];

    if (source === "employees") return employeeOptions();

    if (source === "departments") return departmentOptions();

    if (Array.isArray(source)) {
        return source.map(item => [item,item]);
    }

    return [];
}

function getColumns(page) {

    const columns = {
        employees: [
            ["employeeCode","Code"],
            ["firstName","First Name"],
            ["lastName","Last Name"],
            ["email","Email"],
            ["designation","Designation"],
            ["employmentStatus","Status"]
        ],

        departments: [
            ["departmentCode","Code"],
            ["departmentName","Department"],
            ["description","Description"]
        ],

        attendance: [
            ["employee_ID","Employee"],
            ["attendanceDate","Date"],
            ["checkIn","Check In"],
            ["checkOut","Check Out"],
            ["workingHours","Hours"],
            ["status","Status"]
        ],

        leaves: [
            ["employee_ID","Employee"],
            ["leaveType","Leave Type"],
            ["fromDate","From"],
            ["toDate","To"],
            ["status","Status"]
        ],

        balances: [
            ["employee_ID","Employee"],
            ["year","Year"],
            ["annualAllocation","Allocated"],
            ["usedDays","Used"],
            ["remainingDays","Remaining"]
        ],

        payroll: [
            ["employee_ID","Employee"],
            ["salaryMonth","Month"],
            ["basicSalary","Basic"],
            ["netSalary","Net Salary"],
            ["paymentStatus","Payment"]
        ],

        history: [
            ["entityName","Entity"],
            ["action","Action"],
            ["previousStatus","Previous"],
            ["newStatus","New Status"],
            ["actionBy","Action By"],
            ["actionAt","Action At"]
        ]
    };

    return columns[page];
}

function displayValue(key, record) {

    if (key === "employee_ID") {
        return esc(
            employeeName(
                state.employees.find(
                    employee => employee.ID === record.employee_ID
                )
            )
        );
    }

    if (key === "department_ID") {
        const department = state.departments.find(
            item => item.ID === record.department_ID
        );

        return esc(department?.departmentName || "—");
    }

    if (key === "salary" ||
        key === "basicSalary" ||
        key === "netSalary") {

        return money(record[key]);
    }

    if (key === "fromDate" ||
        key === "toDate" ||
        key === "attendanceDate") {

        return dateText(record[key]);
    }

    if (key === "status" ||
        key === "employmentStatus" ||
        key === "paymentStatus") {

        return `<span class="badge">${esc(record[key] || "—")}</span>`;
    }

    return esc(record[key] ?? "—");
}

async function loadDashboard() {

    $("breadcrumbTitle").textContent = "Dashboard";

    $("pageContainer").innerHTML =
        heading(
            "Welcome to Employee 👋",
            "Your complete HR management workspace."
        ) +
        `<div class="loading">Loading dashboard...</div>`;

    try {

        const data = await api("getHRDashboard()");

        $("pageContainer").innerHTML =
            heading(
                "Welcome to Employee 👋",
                "Your complete HR management workspace."
            ) +

            `<div class="stats-grid">

                <div class="stat-card">
                    <div class="stat-top">Total Employees</div>
                    <div class="stat-value">${data.totalEmployees}</div>
                </div>

                <div class="stat-card">
                    <div class="stat-top">Active Employees</div>
                    <div class="stat-value">${data.activeEmployees}</div>
                </div>

                <div class="stat-card">
                    <div class="stat-top">Departments</div>
                    <div class="stat-value">${data.totalDepartments}</div>
                </div>

                <div class="stat-card">
                    <div class="stat-top">Pending Leaves</div>
                    <div class="stat-value">${data.pendingLeaves}</div>
                </div>

            </div>

            <div class="stats-grid">

                <div class="stat-card">
                    <div class="stat-top">Approved Leaves</div>
                    <div class="stat-value">${data.approvedLeaves}</div>
                </div>

                <div class="stat-card">
                    <div class="stat-top">Rejected Leaves</div>
                    <div class="stat-value">${data.rejectedLeaves}</div>
                </div>

                <div class="stat-card">
                    <div class="stat-top">Today's Attendance</div>
                    <div class="stat-value">${data.todayAttendance}</div>
                </div>

                <div class="stat-card">
                    <div class="stat-top">Total Payroll</div>
                    <div class="stat-value">${money(data.totalPayroll)}</div>
                </div>

            </div>

            <section class="panel">
                <div class="panel-header">
                    <h3>Quick Actions</h3>
                </div>

                <div class="panel-body">
                    <div class="quick-grid">

                        <button class="primary-btn" data-go="employees">
                            Manage Employees
                        </button>

                        <button class="primary-btn" data-go="departments">
                            Manage Departments
                        </button>

                        <button class="primary-btn" data-go="leaves">
                            Review Leaves
                        </button>

                    </div>
                </div>
            </section>`;
    }
    catch (error) {
        $("pageContainer").innerHTML =
            heading("Dashboard","HR overview") +
            `<div class="panel empty-state">${esc(error.message)}</div>`;
    }
}

async function loadModule(page) {

    state.page = page;
    state.pageNo = 1;
    state.search = "";

    const config = modules[page];

    $("breadcrumbTitle").textContent = config.title;

    $("pageContainer").innerHTML =
        heading(config.title,`Manage ${config.title}.`) +
        `<div class="loading">Loading records...</div>`;

    try {

        await loadDropdowns();

        const result = await api(
            `${config.endpoint}?$orderby=createdAt desc`
        );

        state.rows = result.value || [];

        renderModule();
    }
    catch (error) {

        $("pageContainer").innerHTML =
            heading(config.title,"Manage records") +
            `<div class="panel empty-state">${esc(error.message)}</div>`;
    }
}

function renderModule() {

    const config = modules[state.page];
    const columns = getColumns(state.page);

    const filtered = state.rows.filter(record =>
        config.search.some(key =>
            String(record[key] ?? "")
                .toLowerCase()
                .includes(state.search.toLowerCase())
        )
    );

    const pages = Math.max(
        1,
        Math.ceil(filtered.length / state.pageSize)
    );

    state.pageNo = Math.min(state.pageNo,pages);

    const shown = filtered.slice(
        (state.pageNo - 1) * state.pageSize,
        state.pageNo * state.pageSize
    );

    const rows = shown.map(record => {

        const cells = columns.map(([key]) =>
            `<td>${displayValue(key,record)}</td>`
        ).join("");

        const actions = `
            <button class="action-btn"
                    data-view="${esc(record.ID)}">View</button>

            ${config.readOnly ? "" : `
                <button class="action-btn"
                        data-edit="${esc(record.ID)}">Edit</button>

                <button class="action-btn"
                        data-delete="${esc(record.ID)}">Delete</button>
            `}

            ${state.page === "leaves" &&
                record.status === "PENDING" ? `
                <button class="action-btn"
                        data-approve="${esc(record.ID)}">Approve</button>

                <button class="action-btn"
                        data-reject="${esc(record.ID)}">Reject</button>
            ` : ""}
        `;

        return `<tr>${cells}<td><div class="row-actions">${actions}</div></td></tr>`;
    }).join("");

    $("pageContainer").innerHTML =

        heading(
            config.title,
            `Manage ${config.title.toLowerCase()} records.`,
            config.readOnly
                ? ""
                : `<button class="primary-btn" id="addRecord">+ Add ${config.singular}</button>`
        ) +

        `<section class="panel">

            <div class="panel-header">
                <h3>${config.title} Directory</h3>
            </div>

            <div class="panel-body">

                <div class="toolbar">
                    <div class="search-box">
                        <input id="tableSearch"
                               placeholder="Search records..."
                               value="${esc(state.search)}">
                    </div>

                    <button class="secondary-btn" id="refreshBtn">
                        Refresh
                    </button>
                </div>

                <div class="table-wrap">

                    <table>
                        <thead>
                            <tr>
                                ${columns.map(([,label]) =>
                                    `<th>${label}</th>`
                                ).join("")}
                                <th>Actions</th>
                            </tr>
                        </thead>

                        <tbody>
                            ${rows || `
                                <tr>
                                    <td colspan="${columns.length + 1}">
                                        <div class="empty-state">
                                            No records found.
                                        </div>
                                    </td>
                                </tr>
                            `}
                        </tbody>
                    </table>

                </div>

                <div class="pagination">
                    <span>
                        ${filtered.length} record(s)
                    </span>

                    <div>
                        <button id="prevPage"
                                ${state.pageNo <= 1 ? "disabled" : ""}>
                            Previous
                        </button>

                        ${state.pageNo} / ${pages}

                        <button id="nextPage"
                                ${state.pageNo >= pages ? "disabled" : ""}>
                            Next
                        </button>
                    </div>
                </div>

            </div>
        </section>`;

    $("addRecord")?.addEventListener(
        "click",
        () => openForm()
    );

    $("refreshBtn").onclick =
        () => loadModule(state.page);

    $("tableSearch").oninput = event => {
        state.search = event.target.value;
        state.pageNo = 1;
        renderModule();
        $("tableSearch").focus();
    };

    $("prevPage").onclick = () => {
        state.pageNo--;
        renderModule();
    };

    $("nextPage").onclick = () => {
        state.pageNo++;
        renderModule();
    };

    document.querySelectorAll("[data-view]").forEach(button => {
        button.onclick = () => openDetails(button.dataset.view);
    });

    document.querySelectorAll("[data-edit]").forEach(button => {
        button.onclick = () => openForm(button.dataset.edit);
    });

    document.querySelectorAll("[data-delete]").forEach(button => {
        button.onclick = () => deleteRecord(button.dataset.delete);
    });

    document.querySelectorAll("[data-approve]").forEach(button => {
        button.onclick = () => approveLeave(button.dataset.approve);
    });

    document.querySelectorAll("[data-reject]").forEach(button => {
        button.onclick = () => rejectLeave(button.dataset.reject);
    });
}

function renderField(field,record = {}) {

    const [key,label,type,required,source] = field;

    let value = record[key] ?? "";

    if (key === "employeeCode" ||
        key === "departmentCode") {

        return `
            <div class="form-group">
                <label>${label}</label>
                <input class="form-control"
                        value="${esc(value || "Generated automatically")}"
                        readonly>
            </div>
        `;
    }

    if (type === "select") {

        const options = fieldOptions(field);

        return `
            <div class="form-group">
                <label>${label}</label>

                <select class="form-control"
                        name="${key}"
                        ${required ? "required" : ""}>

                    <option value="">Select ${label}</option>

                    ${options.map(([optionValue,optionLabel]) => `
                        <option value="${esc(optionValue)}"
                            ${String(optionValue) === String(value) ? "selected" : ""}>
                            ${esc(optionLabel)}
                        </option>
                    `).join("")}

                </select>
            </div>
        `;
    }

    if (type === "textarea") {

        return `
            <div class="form-group full">
                <label>${label}</label>

                <textarea class="form-control"
                          name="${key}"
                          ${required ? "required" : ""}
                          rows="3">${esc(value)}</textarea>
            </div>
        `;
    }

    return `
        <div class="form-group">
            <label>${label}</label>

            <input class="form-control"
                   type="${type || "text"}"
                   name="${key}"
                   value="${esc(value)}"
                   ${required ? "required" : ""}
                   ${type === "number" ? 'min="0" step="0.01"' : ""}>
        </div>
    `;
}

function openForm(id = null) {

    const config = modules[state.page];

    const record = id
        ? state.rows.find(item => item.ID === id)
        : {};

    $("modalContainer").innerHTML = `

        <div class="modal-overlay" id="modalOverlay">

            <div class="modal">

                <div class="modal-header">
                    <h2>
                        ${id ? "Edit" : "Add"} ${config.singular}
                    </h2>

                    <button class="modal-close"
                            id="closeModal">×</button>
                </div>

                <form id="recordForm">

                    <div class="modal-body">

                        <div class="form-grid">
                            ${config.fields.map(field =>
                                renderField(field,record)
                            ).join("")}
                        </div>

                    </div>

                    <div class="modal-footer">

                        <button type="button"
                                class="secondary-btn"
                                id="cancelModal">
                            Cancel
                        </button>

                        <button type="submit"
                                class="primary-btn">
                            ${id ? "Update Record" : "Create Record"}
                        </button>

                    </div>

                </form>

            </div>
        </div>
    `;

    $("closeModal").onclick = closeModal;
    $("cancelModal").onclick = closeModal;

    $("recordForm").onsubmit = async event => {

        event.preventDefault();

        const formData = new FormData(event.target);
        const data = {};

        for (const [key,value] of formData.entries()) {

            if (value === "") continue;

            const field = config.fields.find(
                item => item[0] === key
            );

            data[key] =
                field?.[2] === "number"
                    ? Number(value)
                    : value;
        }

        try {

            await api(
                id
                    ? `${config.endpoint}(${id})`
                    : config.endpoint,
                {
                    method: id ? "PATCH" : "POST",
                    body: JSON.stringify(data)
                }
            );

            closeModal();

            toast(
                `${config.singular} ${id ? "updated" : "created"} successfully.`
            );

            await loadModule(state.page);
        }
        catch (error) {
            toast(error.message,true);
        }
    };
}

function closeModal() {
    $("modalContainer").innerHTML = "";
}

async function deleteRecord(id) {

    const config = modules[state.page];

    if (!confirm("Are you sure you want to delete this record?")) {
        return;
    }

    try {

        await api(
            `${config.endpoint}(${id})`,
            { method: "DELETE" }
        );

        toast(`${config.singular} deleted successfully.`);

        await loadModule(state.page);
    }
    catch (error) {
        toast(error.message,true);
    }
}

function openDetails(id) {

    const record = state.rows.find(
        item => item.ID === id
    );

    if (!record) return;

    const config = modules[state.page];

    const fields = config.fields.map(field => {

        const key = field[0];

        let value = record[key];

        if (key === "employee_ID") {
            value = employeeName(
                state.employees.find(x => x.ID === value)
            );
        }

        if (key === "department_ID") {
            value = state.departments.find(
                x => x.ID === value
            )?.departmentName;
        }

        return `
            <div class="detail-item">
                <small>${field[1]}</small>
                <strong>${esc(value ?? "—")}</strong>
            </div>
        `;
    }).join("");

    $("modalContainer").innerHTML = `

        <div class="modal-overlay" id="modalOverlay">

            <div class="modal">

                <div class="modal-header">
                    <h2>${config.singular} Details</h2>

                    <button class="modal-close"
                            id="closeModal">×</button>
                </div>

                <div class="modal-body">
                    <div class="detail-grid">
                        ${fields}
                    </div>
                </div>

                <div class="modal-footer">
                    <button class="secondary-btn"
                            id="cancelModal">
                        Close
                    </button>

                    ${config.readOnly ? "" : `
                        <button class="primary-btn"
                                id="editFromView">
                            Edit
                        </button>
                    `}
                </div>

            </div>
        </div>
    `;

    $("closeModal").onclick = closeModal;
    $("cancelModal").onclick = closeModal;

    $("editFromView")?.addEventListener("click",() => {
        closeModal();
        openForm(id);
    });
}

async function approveLeave(id) {

    if (!confirm("Approve this leave request?")) return;

    try {

        await api("approveLeave", {
            method: "POST",
            body: JSON.stringify({
                ID: id,
                actionBy: "HR Admin"
            })
        });

        toast("Leave approved successfully.");

        await loadModule("leaves");
    }
    catch (error) {
        toast(error.message,true);
    }
}

async function rejectLeave(id) {

    const reason = prompt("Enter rejection reason:");

    if (!reason?.trim()) return;

    try {

        await api("rejectLeave", {
            method: "POST",
            body: JSON.stringify({
                ID: id,
                rejectionReason: reason,
                actionBy: "HR Admin"
            })
        });

        toast("Leave rejected successfully.");

        await loadModule("leaves");
    }
    catch (error) {
        toast(error.message,true);
    }
}

async function navigate(page) {

    document.querySelectorAll(".nav-item")
        .forEach(button => {
            button.classList.toggle(
                "active",
                button.dataset.page === page
            );
        });

    $("sidebar").classList.remove("open");

    if (page === "dashboard") {
        state.page = page;
        await loadDashboard();
    } else {
        await loadModule(page);
    }
}

document.querySelectorAll(".nav-item").forEach(button => {
    button.addEventListener("click",() => {
        navigate(button.dataset.page);
    });
});

$("menuToggle").addEventListener("click",() => {
    $("sidebar").classList.toggle("open");
});

$("pageContainer").addEventListener("click",event => {

    const button = event.target.closest("[data-go]");

    if (button) {
        navigate(button.dataset.go);
    }
});

$("todayDate").textContent =
    new Intl.DateTimeFormat("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric"
    }).format(new Date());

navigate("dashboard");
