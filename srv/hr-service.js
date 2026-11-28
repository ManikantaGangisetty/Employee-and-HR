
import cds from "@sap/cds";
import { nextBusinessCode } from "./lib/code-generator.js";

const { SELECT, UPDATE, INSERT } = cds.ql;

export default class HRService extends cds.ApplicationService {

    async init() {

        const {
            Departments,
            Employees,
            LeaveRequests,
            LeaveBalances,
            Attendance,
            Payroll
        } = this.entities;

        // ---------------------------------
        // DEPARTMENT CREATE
        // ---------------------------------

        this.before("CREATE", Departments, async (req) => {

            if (!req.data.departmentCode) {
                req.data.departmentCode =
                    await nextBusinessCode(
                        "employee360.Departments",
                        "departmentCode",
                        "dep"
                    );
            }

            if (!req.data.departmentName?.trim()) {
                return req.error(
                    400,
                    "Department name is required."
                );
            }

            req.data.departmentName =
                req.data.departmentName.trim();
        });

        // ---------------------------------
        // EMPLOYEE CREATE
        // ---------------------------------

        this.before("CREATE", Employees, async (req) => {

            if (!req.data.employeeCode) {
                req.data.employeeCode =
                    await nextBusinessCode(
                        "employee360.Employees",
                        "employeeCode",
                        "emp"
                    );
            }

            if (req.data.email) {
                req.data.email =
                    req.data.email.trim().toLowerCase();
            }

            if (Number(req.data.salary || 0) < 0) {
                return req.error(
                    400,
                    "Salary cannot be negative."
                );
            }
        });

        // ---------------------------------
        // EMPLOYEE EMAIL VALIDATION
        // ---------------------------------

        this.before(
            ["CREATE", "UPDATE"],
            Employees,
            async (req) => {

                if (!req.data.email) return;

                const email =
                    req.data.email.trim().toLowerCase();

                const query = SELECT.one
                    .from("employee360.Employees")
                    .where({ email });

                const existing = await cds.tx(req).run(query);

                if (existing && existing.ID !== req.data.ID) {
                    return req.error(
                        409,
                        "Email already exists."
                    );
                }

                req.data.email = email;
            }
        );

        // ---------------------------------
        // LEAVE VALIDATION
        // ---------------------------------

        this.before(
            ["CREATE", "UPDATE"],
            LeaveRequests,
            (req) => {

                const { fromDate, toDate } = req.data;

                if (
                    fromDate &&
                    toDate &&
                    toDate < fromDate
                ) {
                    return req.error(
                        400,
                        "Leave end date cannot be earlier than start date."
                    );
                }
            }
        );

        // ---------------------------------
        // LEAVE BALANCE CALCULATION
        // ---------------------------------

        this.before(
            ["CREATE", "UPDATE"],
            LeaveBalances,
            (req) => {

                const allocation =
                    Number(req.data.annualAllocation ?? 12);

                const used =
                    Number(req.data.usedDays ?? 0);

                if (
                    allocation < 0 ||
                    used < 0 ||
                    used > allocation
                ) {
                    return req.error(
                        400,
                        "Invalid leave balance."
                    );
                }

                if (
                    req.data.annualAllocation !== undefined ||
                    req.data.usedDays !== undefined ||
                    req.event === "CREATE"
                ) {
                    req.data.remainingDays =
                        allocation - used;
                }
            }
        );

        // ---------------------------------
        // PAYROLL CALCULATION
        // ---------------------------------

        this.before(
            ["CREATE", "UPDATE"],
            Payroll,
            (req) => {

                const basic =
                    Number(req.data.basicSalary ?? 0);

                const allowances =
                    Number(req.data.allowances ?? 0);

                const deductions =
                    Number(req.data.deductions ?? 0);

                if (
                    basic < 0 ||
                    allowances < 0 ||
                    deductions < 0
                ) {
                    return req.error(
                        400,
                        "Payroll values cannot be negative."
                    );
                }

                if (
                    req.event === "CREATE" ||
                    req.data.basicSalary !== undefined ||
                    req.data.allowances !== undefined ||
                    req.data.deductions !== undefined
                ) {
                    req.data.netSalary =
                        basic + allowances - deductions;
                }
            }
        );

        // ---------------------------------
        // ATTENDANCE WORKING HOURS
        // ---------------------------------

        this.before(
            ["CREATE", "UPDATE"],
            Attendance,
            (req) => {

                const { checkIn, checkOut } = req.data;

                if (checkIn && checkOut) {

                    const minutes = (time) => {
                        const parts = String(time).split(":");

                        return (
                            Number(parts[0]) * 60 +
                            Number(parts[1])
                        );
                    };

                    let difference =
                        minutes(checkOut) - minutes(checkIn);

                    if (difference < 0) {
                        difference += 1440;
                    }

                    req.data.workingHours =
                        Math.round(
                            difference / 60 * 100
                        ) / 100;
                }
            }
        );

        // ---------------------------------
        // APPROVE LEAVE
        // ---------------------------------

        this.on("approveLeave", async (req) => {

            const {
                ID,
                actionBy = "HR Admin"
            } = req.data;

            if (!ID) {
                return req.error(
                    400,
                    "Leave ID is required."
                );
            }

            const tx = cds.tx(req);

            const leave = await tx.run(
                SELECT.one
                    .from("employee360.LeaveRequests")
                    .where({ ID })
            );

            if (!leave) {
                return req.error(
                    404,
                    "Leave request not found."
                );
            }

            if (leave.status !== "PENDING") {
                return req.error(
                    409,
                    "Only pending leaves can be approved."
                );
            }

            const from = new Date(
                `${leave.fromDate}T00:00:00Z`
            );

            const to = new Date(
                `${leave.toDate}T00:00:00Z`
            );

            const days =
                Math.floor(
                    (to - from) / 86400000
                ) + 1;

            if (days <= 0) {
                return req.error(
                    400,
                    "Invalid leave dates."
                );
            }

            const year = from.getUTCFullYear();

            const balance = await tx.run(
                SELECT.one
                    .from("employee360.LeaveBalances")
                    .where({
                        employee_ID: leave.employee_ID,
                        year
                    })
            );

            if (
                balance &&
                Number(balance.remainingDays) < days
            ) {
                return req.error(
                    409,
                    "Insufficient leave balance."
                );
            }

            await tx.run(
                UPDATE("employee360.LeaveRequests")
                    .set({
                        status: "APPROVED",
                        approvedBy: actionBy,
                        rejectionReason: null
                    })
                    .where({ ID })
            );

            if (balance) {

                const usedDays =
                    Number(balance.usedDays) + days;

                await tx.run(
                    UPDATE("employee360.LeaveBalances")
                        .set({
                            usedDays,
                            remainingDays:
                                Number(balance.annualAllocation)
                                - usedDays
                        })
                        .where({ ID: balance.ID })
                );
            }

            await tx.run(
                INSERT.into("employee360.ApprovalHistory")
                    .entries({
                        entityName: "LeaveRequests",
                        entityID: ID,
                        action: "APPROVE",
                        previousStatus: "PENDING",
                        newStatus: "APPROVED",
                        comments: `Approved ${days} day(s)`,
                        actionBy,
                        actionAt: new Date()
                    })
            );

            return {
                success: true,
                message: "Leave approved successfully."
            };
        });

        // ---------------------------------
        // REJECT LEAVE
        // ---------------------------------

        this.on("rejectLeave", async (req) => {

            const {
                ID,
                rejectionReason,
                actionBy = "HR Admin"
            } = req.data;

            if (!ID || !rejectionReason?.trim()) {
                return req.error(
                    400,
                    "Leave ID and rejection reason are required."
                );
            }

            const tx = cds.tx(req);

            const leave = await tx.run(
                SELECT.one
                    .from("employee360.LeaveRequests")
                    .where({ ID })
            );

            if (!leave) {
                return req.error(
                    404,
                    "Leave request not found."
                );
            }

            if (leave.status !== "PENDING") {
                return req.error(
                    409,
                    "Only pending leaves can be rejected."
                );
            }

            await tx.run(
                UPDATE("employee360.LeaveRequests")
                    .set({
                        status: "REJECTED",
                        approvedBy: actionBy,
                        rejectionReason: rejectionReason.trim()
                    })
                    .where({ ID })
            );

            await tx.run(
                INSERT.into("employee360.ApprovalHistory")
                    .entries({
                        entityName: "LeaveRequests",
                        entityID: ID,
                        action: "REJECT",
                        previousStatus: "PENDING",
                        newStatus: "REJECTED",
                        comments: rejectionReason.trim(),
                        actionBy,
                        actionAt: new Date()
                    })
            );

            return {
                success: true,
                message: "Leave rejected successfully."
            };
        });

        // ---------------------------------
        // HR DASHBOARD
        // ---------------------------------

        this.on("getHRDashboard", async (req) => {

            const tx = cds.tx(req);

            const today =
                new Date().toISOString().slice(0, 10);

            const count = async (entity, where = {}) => {
                const rows = await tx.run(
                    SELECT.from(entity)
                        .where(where)
                        .columns("ID")
                );

                return rows.length;
            };

            const [
                totalEmployees,
                activeEmployees,
                totalDepartments,
                pendingLeaves,
                approvedLeaves,
                rejectedLeaves,
                todayAttendance,
                payroll
            ] = await Promise.all([

                count("employee360.Employees"),

                count(
                    "employee360.Employees",
                    { employmentStatus: "ACTIVE" }
                ),

                count("employee360.Departments"),

                count(
                    "employee360.LeaveRequests",
                    { status: "PENDING" }
                ),

                count(
                    "employee360.LeaveRequests",
                    { status: "APPROVED" }
                ),

                count(
                    "employee360.LeaveRequests",
                    { status: "REJECTED" }
                ),

                count(
                    "employee360.Attendance",
                    { attendanceDate: today }
                ),

                tx.run(
                    SELECT.from("employee360.Payroll")
                        .columns("netSalary")
                )
            ]);

            const totalPayroll = payroll.reduce(
                (sum, row) =>
                    sum + Number(row.netSalary || 0),
                0
            );

            return {
                totalEmployees,
                activeEmployees,
                totalDepartments,
                pendingLeaves,
                approvedLeaves,
                rejectedLeaves,
                todayAttendance,
                totalPayroll
            };
        });

        return super.init();
    }
}
