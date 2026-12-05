import { describe, expect, it } from "vitest";
import type { ContainerStatus } from "@/db/schema";
import { STATUS_ORDER, expensesOpen, planStatusChange } from "@/features/containers/status";

const at = (status: ContainerStatus, arrivedOn: string | null = null, deliveredOn: string | null = null) => ({ status, arrivedOn, deliveredOn });

describe("planStatusChange (three stages, owner 2026-12-05)", () => {
    it("lists exactly three stages: تم التسجيل → خروج من أم قصر → تم التسليم", () => {
        expect(STATUS_ORDER).toEqual(["on_the_way", "exited", "delivered"]);
    });

    it("moves one step forward with no note needed and sets the exit date", () => {
        const plan = planStatusChange(at("on_the_way"), "exited", "2026-11-14");
        expect(plan.isBackward).toBe(false);
        expect(plan.steps).toEqual([{ from: "on_the_way", to: "exited" }]);
        expect(plan.dates).toEqual({ exitedOn: "2026-11-14" });
    });

    it("records every skipped step with the same date", () => {
        const plan = planStatusChange(at("on_the_way"), "delivered", "2026-11-20");
        expect(plan.steps).toEqual([
            { from: "on_the_way", to: "exited" },
            { from: "exited", to: "delivered" },
        ]);
        expect(plan.dates).toEqual({ exitedOn: "2026-11-20", deliveredOn: "2026-11-20" });
    });

    it("an old «وصول إلى أم قصر» or «confirmed» row can still move on, never to the retired stages", () => {
        expect(planStatusChange(at("arrived", "2026-11-14"), "exited", "2026-11-16").steps).toEqual([{ from: "arrived", to: "exited" }]);
        expect(planStatusChange(at("confirmed"), "exited", "2026-11-16").steps).toEqual([
            { from: "confirmed", to: "on_the_way" },
            { from: "on_the_way", to: "exited" },
        ]);
        expect(() => planStatusChange(at("on_the_way"), "arrived", "2026-11-14")).toThrow("اختر المرحلة");
        expect(() => planStatusChange(at("exited"), "confirmed", "2026-11-15", "سبب")).toThrow("اختر المرحلة");
    });

    it("needs a reason to move backward", () => {
        expect(() => planStatusChange(at("exited"), "on_the_way", "2026-11-15")).toThrow("اكتب سبب الرجوع");
        expect(() => planStatusChange(at("exited"), "on_the_way", "2026-11-15", "   ")).toThrow("اكتب سبب الرجوع");
    });

    it("moving backward is one step in the history and clears the later dates", () => {
        const plan = planStatusChange(at("delivered", "2026-11-14", "2026-11-20"), "on_the_way", "2026-11-21", "أدخلت بالخطأ");
        expect(plan.isBackward).toBe(true);
        expect(plan.steps).toEqual([{ from: "delivered", to: "on_the_way" }]);
        expect(plan.dates).toEqual({ arrivedOn: null, exitedOn: null, deliveredOn: null });
        expect(planStatusChange(at("delivered", null, "2026-11-20"), "exited", "2026-11-21", "خطأ").dates).toEqual({ deliveredOn: null });
    });

    it("refuses the current status and a bad date", () => {
        expect(() => planStatusChange(at("exited"), "exited", "2026-11-14")).toThrow("في هذه المرحلة");
        expect(() => planStatusChange(at("on_the_way"), "exited", "14/11/2026")).toThrow("التاريخ");
    });

    it("expenses open only once the container is out of Umm Qasr", () => {
        expect(expensesOpen("on_the_way")).toBe(false);
        expect(expensesOpen("arrived")).toBe(false);
        expect(expensesOpen("exited")).toBe(true);
        expect(expensesOpen("delivered")).toBe(true);
    });
});
