"use client";

import { useEffect, useMemo, useState } from "react";
import { AlertTriangle, Check } from "@untitledui/icons";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { AppDialog } from "@/components/app/app-dialog";
import { DateField } from "@/components/app/date-field";
import { EntityCombobox } from "@/components/app/entity-combobox";
import { optionalLabel } from "@/components/app/field-label";
import { QuickAddDialog } from "@/components/app/quick-add-dialogs";
import { SegmentedControl } from "@/components/app/segmented-control";
import { SelectField } from "@/components/app/select-field";
import { Button } from "@/components/base/buttons/button";
import { Input } from "@/components/base/input/input";
import { Toggle } from "@/components/base/toggle/toggle";
import type { Currency } from "@/db/schema";
import type { VaultShortfall } from "@/features/ledger/vault-check";
import { checkMoneyAction, editMoneyAction, postMoneyAction, traderDebtsAction } from "@/features/money/actions";
import {
    type FormErrors,
    type MoneyFormOptions,
    type MoneyFormState,
    type PaymentExtra,
    type Prefill,
    debtSide,
    emptyForm,
    formSentence,
    fullAmount,
    noteText,
    onAmountChange,
    onDebtChange,
    onRateChange,
    passesFor,
    paymentPlanFor,
    toMoneyInput,
    validateForm,
    vaultFor,
} from "@/features/money/form-model";
import type { TraderDebts } from "@/features/money/payment-plan";
import { type MoneyKind, type PayReason, otherCurrency } from "@/features/money/schemas";
import { useAction } from "@/hooks/use-action";
import { formatDate, formatMoney } from "@/lib/format";
import { t } from "@/lib/i18n";
import { cx } from "@/utils/cx";
import { balanceWords } from "./money-kinds";
import { PaymentCoverage } from "./payment-coverage";

const CURRENCY_OPTIONS: { value: Currency; label: string }[] = [
    { value: "IQD", label: "دينار" },
    { value: "USD", label: "دولار" },
];
const REASONS: { value: PayReason; label: string }[] = [
    { value: "refund", label: "إرجاع" },
    { value: "advance", label: "سلفة" },
    { value: "other", label: "أخرى" },
];
const RECEIPT_WORD: Record<MoneyKind, string> = {
    receive_trader: "وصل قبض",
    receive_party: "وصل قبض",
    deposit: "وصل قبض",
    pay_party: "وصل صرف",
    pay_trader: "وصل صرف",
    withdraw: "وصل صرف",
    expense: "وصل صرف",
    transfer: "وصل تحويل",
    exchange: "وصل تصريف",
};
const CURRENCY_NAME: Record<Currency, string> = { IQD: "بالدينار", USD: "بالدولار" };

const numInput = "num [direction:ltr] text-end";

/** One form for the nine money actions (PRD §8.7). Fields appear only when that action needs them. */
export function MoneyForm({
    kind,
    options,
    reasons = [],
    today,
    prefill,
    initial,
    edit,
}: {
    kind: MoneyKind;
    options: MoneyFormOptions;
    /** Reasons the owner wrote most for this action, offered as one-tap chips. */
    reasons?: string[];
    today: string;
    prefill: Prefill;
    /** «تعديل الوصل»: the receipt's values, and the receipt being edited (owner, 2026-12-05). */
    initial?: Partial<MoneyFormState>;
    edit?: { entryId: string; receiptNo: string };
}) {
    const router = useRouter();
    const [opts, setOpts] = useState(options);
    const [f, setF] = useState<MoneyFormState>(() => ({ ...emptyForm(kind, options, today, prefill), ...initial }));
    const [errors, setErrors] = useState<FormErrors>({});
    const [confirm, setConfirm] = useState<{ sentence: string; shortfalls: VaultShortfall[] } | null>(null);
    const [addCategory, setAddCategory] = useState<string | null>(null);

    // Customer payment: the customer's debts by container, to show what this payment covers.
    const [debts, setDebts] = useState<TraderDebts | null>(null);
    const debtCurrency = debtSide(f).currency;
    useEffect(() => {
        if (kind !== "receive_trader" || !f.traderId) {
            setDebts(null);
            return;
        }
        let live = true;
        traderDebtsAction({ traderId: f.traderId, currency: debtCurrency }).then((r) => live && setDebts(r.ok ? r.data : null));
        return () => {
            live = false;
        };
    }, [kind, f.traderId, debtCurrency]);
    const plan = kind === "receive_trader" ? paymentPlanFor(f, debts) : null;
    const extra: PaymentExtra = { debts, plan, traderName: opts.traders.find((x) => x.id === f.traderId)?.name };

    const check = useAction(checkMoneyAction);
    const saveNew = useAction(postMoneyAction, {
        success: (d) => t("toast.receiptSaved", { number: d.receiptNo }),
        onSuccess: (d) => router.push(`/money/receipts/${d.entryId}`),
    });
    const saveEdit = useAction((input: Parameters<typeof postMoneyAction>[0]) => editMoneyAction(edit?.entryId ?? "", input), {
        success: (d) => `تم تعديل الوصل ${d.receiptNo}. القاصة تحدّثت`,
        onSuccess: (d) => router.push(`/money/receipts/${d.entryId}`),
    });
    const save = edit ? saveEdit : saveNew;

    const update = (next: MoneyFormState, touched: string[]) => {
        setF(next);
        if (touched.some((k) => errors[k])) setErrors((e) => Object.fromEntries(Object.entries(e).filter(([k]) => !touched.includes(k))));
    };
    const set = (p: Partial<MoneyFormState>, touched: string[] = Object.keys(p)) => update({ ...f, ...p }, touched);

    const other = otherCurrency(f.currency);
    const usesTrader = kind === "receive_trader" || kind === "pay_trader";
    const usesParty = kind === "receive_party" || kind === "pay_party";
    const usesVault = kind !== "transfer" && kind !== "exchange";
    const canFx = kind === "receive_trader" || kind === "pay_party";

    const vaultItems = (c: Currency, exclude?: string | null) =>
        opts.vaults
            .filter((v) => v.allowedCurrencies.includes(c) && v.id !== exclude)
            .map((v) => ({ id: v.id, label: v.name, supportingText: formatMoney(v.balance[c], c) }));
    const traderItems = useMemo(() => opts.traders.map((x) => ({ id: x.id, label: x.name, supportingText: balanceWords(x.balance) })), [opts.traders]);
    const partyItems = useMemo(
        () =>
            opts.parties.map((x) => ({
                id: x.id,
                label: x.name,
                supportingText: balanceWords(x.balance)
                    .replace(/^له /, "المستحق لهم ")
                    .replace(/ · له /, " · المستحق لهم "),
            })),
        [opts.parties],
    );

    const changeCurrency = (c: Currency) => {
        const base: MoneyFormState = {
            ...f,
            currency: c,
            vaultId: vaultFor(opts, c, f.vaultId),
            fromVaultId: vaultFor(opts, c, f.fromVaultId),
            toVaultId:
                kind === "exchange"
                    ? vaultFor(opts, otherCurrency(c), f.toVaultId)
                    : f.toVaultId && opts.vaults.find((v) => v.id === f.toVaultId)?.allowedCurrencies.includes(c)
                      ? f.toVaultId
                      : null,
        };
        update(onAmountChange(base, f.amount), ["currency", "vaultId", "fromVaultId", "toVaultId"]);
    };

    const full = fullAmount(kind, f, opts);

    const onSave = async () => {
        const e = validateForm(kind, f, extra);
        setErrors(e);
        if (Object.keys(e).length) {
            toast.error("راجع الحقول المعلّمة بالأحمر");
            requestAnimationFrame(() => document.querySelector<HTMLElement>("[data-invalid] input, [data-invalid] button")?.focus());
            return;
        }
        toast.dismiss();
        const res = await check.run(toMoneyInput(kind, f, false, extra));
        if (!res.ok) {
            setErrors(res.fieldErrors ?? {});
            return;
        }
        setConfirm({ sentence: formSentence(kind, f, opts), shortfalls: res.data });
    };

    const onConfirm = async () => {
        const res = await save.run(toMoneyInput(kind, f, !!confirm?.shortfalls.length, extra));
        if (res.ok || !res.fieldErrors) return;
        if (res.fieldErrors.allowNegative) {
            setConfirm(null);
            return onSave();
        }
        setConfirm(null);
        setErrors(res.fieldErrors);
    };

    const fxToggle = canFx && (
        <div className="flex flex-col gap-4 border-t border-secondary pt-5">
            <Toggle
                size="md"
                label="الدفع بعملة أخرى"
                hint={
                    kind === "receive_trader"
                        ? `التاجر يدفع ${CURRENCY_NAME[f.currency]} عن دين ${CURRENCY_NAME[other]}`
                        : `ندفع ${CURRENCY_NAME[f.currency]} عن مستحق ${CURRENCY_NAME[other]}`
                }
                isSelected={f.fxOn}
                onChange={(on) => update(on ? onAmountChange({ ...f, fxOn: true }, f.amount) : { ...f, fxOn: false }, ["fx.debtAmount", "rate"])}
            />
            {f.fxOn && (
                <div className="grid gap-4 sm:grid-cols-2">
                    <Input
                        label="سعر الصرف (دينار لكل دولار)"
                        size="lg"
                        inputMode="decimal"
                        inputClassName={numInput}
                        value={f.rate}
                        onChange={(v) => update(onRateChange(f, v), ["rate", "fx.debtAmount"])}
                        isInvalid={!!errors.rate}
                        hint={errors.rate ?? "يُملأ بآخر سعر استخدمته"}
                    />
                    <Input
                        label={kind === "receive_trader" ? `يُخصم من دينه ${CURRENCY_NAME[other]}` : `يُسدَّد من المستحق ${CURRENCY_NAME[other]}`}
                        size="lg"
                        inputMode="decimal"
                        inputClassName={numInput}
                        value={f.debtAmount}
                        onChange={(v) => update(onDebtChange(f, v), ["fx.debtAmount", "rate"])}
                        isInvalid={!!errors["fx.debtAmount"]}
                        hint={errors["fx.debtAmount"] ?? "يتغير السعر إذا عدّلت هذا المبلغ"}
                    />
                </div>
            )}
        </div>
    );

    return (
        <>
            <form
                noValidate
                className="flex w-full max-w-[42rem] flex-col gap-6 surface p-5 pb-32 md:p-7 lg:pb-7"
                onSubmit={(e) => {
                    e.preventDefault();
                    onSave();
                }}
            >
                {usesTrader && (
                    <div className="flex flex-col gap-2" data-invalid={errors.traderId ? "" : undefined}>
                        <EntityCombobox
                            label="التاجر"
                            aria-label="التاجر"
                            isRequired
                            items={traderItems}
                            value={f.traderId}
                            onChange={(id) => set({ traderId: id })}
                            placeholder="اكتب اسم التاجر"
                            isInvalid={!!errors.traderId}
                            hint={errors.traderId}
                        />
                        {kind === "receive_trader" && full && (
                            <FullButton onPress={() => set({ ...full }, ["amount", "fx.debtAmount"])}>
                                تسديد الدين كاملاً ({formatMoney(f.fxOn ? (full.debtAmount ?? "0") : full.amount, f.fxOn ? other : f.currency)})
                            </FullButton>
                        )}
                    </div>
                )}

                {usesParty && (
                    <div className="flex flex-col gap-2" data-invalid={errors.partyId ? "" : undefined}>
                        <EntityCombobox
                            label="الجهة"
                            aria-label="الجهة"
                            isRequired
                            items={partyItems}
                            value={f.partyId}
                            onChange={(id) => set({ partyId: id })}
                            isInvalid={!!errors.partyId}
                            hint={errors.partyId}
                        />
                        {kind === "pay_party" && full && (
                            <FullButton onPress={() => set({ ...full }, ["amount", "fx.debtAmount"])}>
                                تسديد كامل المستحق ({formatMoney(f.fxOn ? (full.debtAmount ?? "0") : full.amount, f.fxOn ? other : f.currency)})
                            </FullButton>
                        )}
                    </div>
                )}

                {kind === "expense" && (
                    <div className="grid gap-4 sm:grid-cols-2">
                        <div data-invalid={errors.categoryId ? "" : undefined}>
                            <EntityCombobox
                                label="التصنيف"
                                aria-label="التصنيف"
                                isRequired
                                items={opts.categories.map((c) => ({ id: c.id, label: c.name }))}
                                value={f.categoryId}
                                onChange={(id) => set({ categoryId: id })}
                                addLabel="إضافة تصنيف جديد"
                                onAdd={(typed) => setAddCategory(typed)}
                                isInvalid={!!errors.categoryId}
                                hint={errors.categoryId}
                            />
                        </div>
                        <Input
                            label={optionalLabel("المستفيد")}
                            size="lg"
                            value={f.payee}
                            onChange={(v) => set({ payee: v })}
                            placeholder="مثلاً: صاحب المكتب"
                        />
                    </div>
                )}

                {kind === "exchange" ? (
                    <>
                        <fieldset className="flex flex-col gap-4">
                            <legend className="mb-4 text-md font-semibold text-primary">ما يخرج</legend>
                            <SegmentedControl label="العملة" value={f.currency} onChange={changeCurrency} options={CURRENCY_OPTIONS} />
                            <div className="grid gap-4 sm:grid-cols-2">
                                <div data-invalid={errors.fromVaultId ? "" : undefined}>
                                    <SelectField
                                        label="من قاصة"
                                        isRequired
                                        items={vaultItems(f.currency)}
                                        value={f.fromVaultId}
                                        onChange={(id) => set({ fromVaultId: id })}
                                        isInvalid={!!errors.fromVaultId}
                                        hint={errors.fromVaultId}
                                    />
                                </div>
                                <div data-invalid={errors.fromAmount ? "" : undefined}>
                                    <Input
                                        label={`المبلغ ${CURRENCY_NAME[f.currency]}`}
                                        isRequired
                                        size="lg"
                                        inputMode="decimal"
                                        inputClassName={numInput}
                                        placeholder="0"
                                        value={f.amount}
                                        onChange={(v) => update(onAmountChange(f, v), ["fromAmount", "toAmount"])}
                                        isInvalid={!!errors.fromAmount}
                                        hint={errors.fromAmount}
                                    />
                                </div>
                            </div>
                        </fieldset>
                        <Input
                            label="سعر الصرف (دينار لكل دولار)"
                            size="lg"
                            inputMode="decimal"
                            inputClassName={numInput}
                            className="sm:max-w-[calc(50%-0.5rem)]"
                            value={f.rate}
                            onChange={(v) => update(onRateChange(f, v), ["rate", "toAmount"])}
                            isInvalid={!!errors.rate}
                            hint={errors.rate}
                        />
                        <fieldset className="flex flex-col gap-4 border-t border-secondary pt-5">
                            <legend className="sr-only">ما يدخل</legend>
                            <p aria-hidden="true" className="text-md font-semibold text-primary">
                                ما يدخل ({other === "USD" ? "دولار" : "دينار"})
                            </p>
                            <div className="grid gap-4 sm:grid-cols-2">
                                <div data-invalid={errors.toVaultId ? "" : undefined}>
                                    <SelectField
                                        label="إلى قاصة"
                                        isRequired
                                        items={vaultItems(other)}
                                        value={f.toVaultId}
                                        onChange={(id) => set({ toVaultId: id })}
                                        isInvalid={!!errors.toVaultId}
                                        hint={errors.toVaultId ?? (vaultItems(other).length ? undefined : "لا توجد قاصة بهذه العملة")}
                                    />
                                </div>
                                <div data-invalid={errors.toAmount ? "" : undefined}>
                                    <Input
                                        label={`المبلغ المستلم ${CURRENCY_NAME[other]}`}
                                        isRequired
                                        size="lg"
                                        inputMode="decimal"
                                        inputClassName={numInput}
                                        placeholder="0"
                                        value={f.toAmount}
                                        onChange={(v) => update(onDebtChange(f, v), ["toAmount", "rate"])}
                                        isInvalid={!!errors.toAmount}
                                        hint={errors.toAmount ?? "يتغير السعر إذا عدّلت هذا المبلغ"}
                                    />
                                </div>
                            </div>
                        </fieldset>
                    </>
                ) : (
                    <div className="grid gap-4 sm:grid-cols-[1fr_auto] sm:items-start" data-invalid={errors.amount ? "" : undefined}>
                        <Input
                            label="المبلغ"
                            isRequired
                            size="lg"
                            inputMode="decimal"
                            inputClassName={`${numInput} text-lg`}
                            placeholder="0"
                            value={f.amount}
                            onChange={(v) => update(onAmountChange(f, v), ["amount", "fx.debtAmount"])}
                            isInvalid={!!errors.amount}
                            hint={errors.amount}
                        />
                        <SegmentedControl label="العملة" value={f.currency} onChange={changeCurrency} options={CURRENCY_OPTIONS} />
                    </div>
                )}

                {usesVault && (
                    <div data-invalid={errors.vaultId ? "" : undefined}>
                        <SelectField
                            label={kind === "receive_trader" || kind === "receive_party" || kind === "deposit" ? "إلى قاصة" : "من قاصة"}
                            isRequired
                            items={vaultItems(f.currency)}
                            value={f.vaultId}
                            onChange={(id) => set({ vaultId: id })}
                            isInvalid={!!errors.vaultId}
                            hint={errors.vaultId ?? (vaultItems(f.currency).length ? undefined : "لا توجد قاصة بهذه العملة")}
                            placeholder="اختر القاصة"
                        />
                    </div>
                )}

                {kind === "transfer" && (
                    <div className="grid gap-4 sm:grid-cols-2">
                        <div data-invalid={errors.fromVaultId ? "" : undefined}>
                            <SelectField
                                label="من قاصة"
                                isRequired
                                items={vaultItems(f.currency)}
                                value={f.fromVaultId}
                                onChange={(id) => set({ fromVaultId: id, toVaultId: f.toVaultId === id ? null : f.toVaultId })}
                                isInvalid={!!errors.fromVaultId}
                                hint={errors.fromVaultId}
                            />
                        </div>
                        <div data-invalid={errors.toVaultId ? "" : undefined}>
                            <SelectField
                                label="إلى قاصة"
                                isRequired
                                items={vaultItems(f.currency, f.fromVaultId)}
                                value={f.toVaultId}
                                onChange={(id) => set({ toVaultId: id })}
                                isInvalid={!!errors.toVaultId}
                                hint={errors.toVaultId ?? (vaultItems(f.currency, f.fromVaultId).length ? undefined : "لا توجد قاصة أخرى بهذه العملة")}
                                placeholder="اختر القاصة"
                            />
                        </div>
                    </div>
                )}

                {fxToggle}

                {kind === "receive_trader" && plan && debts && (
                    <PaymentCoverage
                        plan={plan}
                        debts={debts}
                        paid={debtSide(f).amount ?? "0"}
                        passOn={f.passOn}
                        passes={passesFor(f, extra)}
                        errors={errors}
                        vaultName={opts.vaults.find((v) => v.id === f.vaultId)?.name ?? "القاصة"}
                        onPassOn={(on) => set({ passOn: on }, ["passes"])}
                        onPassAmount={(partyId, v) => set({ passAmounts: { ...f.passAmounts, [partyId]: v } }, [`passes.${partyId}`, "passes"])}
                    />
                )}

                {kind === "pay_trader" && <SegmentedControl label="السبب" value={f.payReason} onChange={(r) => set({ payReason: r })} options={REASONS} />}

                <div className="grid gap-4 border-t border-secondary pt-5 sm:grid-cols-2">
                    <div data-invalid={errors.date ? "" : undefined}>
                        <DateField
                            label="التاريخ"
                            aria-label="التاريخ"
                            isRequired
                            value={f.date}
                            onChange={(d) => set({ date: d })}
                            isInvalid={!!errors.date}
                            hint={errors.date}
                        />
                    </div>
                    <div data-invalid={errors.note ? "" : undefined} className="flex flex-col gap-3">
                        <Input
                            label={optionalLabel("البيان (سبب الحركة)")}
                            size="lg"
                            value={noteText(kind, f, extra)}
                            onChange={(v) => set({ note: v, noteTouched: true }, ["note"])}
                            placeholder="مثلاً: إيجار المكتب لشهر 11"
                            isInvalid={!!errors.note}
                            hint={errors.note ?? "اختياري. إذا تركته فارغاً يكتبه التطبيق تلقائياً، ويظهر على الوصل"}
                        />
                        {reasons.length > 0 && (
                            <div className="flex flex-col gap-2">
                                <span className="text-sm font-medium text-secondary">بيانات سابقة، اضغط لاختيار واحد:</span>
                                <ul className="flex flex-wrap gap-2">
                                    {reasons.map((r) => {
                                        const on = noteText(kind, f, extra).trim() === r;
                                        return (
                                            <li key={r}>
                                                <button
                                                    type="button"
                                                    onClick={() => set({ note: on ? "" : r, noteTouched: true }, ["note"])}
                                                    aria-pressed={on}
                                                    className={cx(
                                                        "inline-flex min-h-11 max-w-full items-center gap-1.5 rounded-full px-4 py-2 text-start text-md font-medium ring-1 outline-focus-ring transition duration-100 ease-linear ring-inset focus-visible:outline-2 focus-visible:outline-offset-2 active:scale-[0.97]",
                                                        on
                                                            ? "bg-brand-solid text-white ring-transparent"
                                                            : "bg-primary text-secondary ring-primary hover:bg-primary_hover",
                                                    )}
                                                >
                                                    {on && <Check className="size-4 shrink-0" aria-hidden="true" />}
                                                    <span className="line-clamp-2">{r}</span>
                                                </button>
                                            </li>
                                        );
                                    })}
                                </ul>
                            </div>
                        )}
                    </div>
                </div>

                <div className="no-print fixed inset-x-3 bottom-[calc(max(0.75rem,env(safe-area-inset-bottom))+5rem)] z-10 rounded-3xl glass p-3 shadow-hero lg:static lg:bg-transparent lg:p-0 lg:shadow-none lg:backdrop-blur-none">
                    <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-start">
                        <Button type="submit" size="lg" className="sm:min-w-48" isLoading={check.pending} showTextWhileLoading>
                            {edit ? "حفظ التعديل" : "حفظ وإصدار الوصل"}
                        </Button>
                        <Button size="lg" color="tertiary" href="/money" className="max-sm:hidden">
                            {t("action.cancel")}
                        </Button>
                    </div>
                </div>
            </form>

            <AppDialog
                isOpen={!!confirm}
                onOpenChange={(o) => !o && !save.pending && setConfirm(null)}
                isDismissable={!save.pending}
                size="md"
                title="تأكيد العملية"
                footer={
                    <>
                        <Button size="lg" color="secondary" onClick={() => setConfirm(null)} isDisabled={save.pending}>
                            رجوع
                        </Button>
                        <Button size="lg" onClick={onConfirm} isLoading={save.pending} showTextWhileLoading>
                            {confirm?.shortfalls.length ? "نعم، احفظ رغم ذلك" : "تأكيد وحفظ"}
                        </Button>
                    </>
                }
            >
                {confirm && (
                    <>
                        <p className="text-lg text-primary">{confirm.sentence}</p>
                        <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 border-y border-secondary py-3 text-md">
                            <dt className="text-tertiary">التاريخ</dt>
                            <dd className="text-primary">
                                <bdi className="num">{f.date ? formatDate(f.date) : "—"}</bdi>
                            </dd>
                            <dt className="text-tertiary">الوصل</dt>
                            <dd className="text-primary">{RECEIPT_WORD[kind]}</dd>
                            <dt className="text-tertiary">البيان</dt>
                            <dd className={noteText(kind, f, extra).trim() ? "text-primary" : "text-tertiary"}>
                                {noteText(kind, f, extra).trim() || "يكتبه التطبيق تلقائياً"}
                            </dd>
                            {kind === "receive_trader" &&
                                f.passOn &&
                                passesFor(f, extra)
                                    .filter((p) => Number(p.amount.replace(/[^\d.]/g, "")) > 0)
                                    .map((p) => <ConfirmPass key={p.partyId} name={p.partyName} amount={p.amount} currency={debtCurrency} />)}
                        </dl>
                        {confirm.shortfalls.length > 0 && (
                            <div
                                className="ring-warning-200 flex gap-3 rounded-lg bg-warning-primary p-3 text-sm text-warning-primary ring-1 ring-inset"
                                role="alert"
                            >
                                <AlertTriangle className="size-5 shrink-0" aria-hidden="true" />
                                <div className="flex flex-col gap-1">
                                    {confirm.shortfalls.map((s) => (
                                        <p key={`${s.vaultId}:${s.currency}`}>
                                            رصيد «{s.vaultName}» سيصبح <bdi className="num">{formatMoney(s.after, s.currency)}</bdi>.
                                        </p>
                                    ))}
                                    <p className="font-semibold">{t("warn.negativeVault")}</p>
                                </div>
                            </div>
                        )}
                    </>
                )}
            </AppDialog>

            <QuickAddDialog
                kind="expense_categories"
                isOpen={addCategory !== null}
                onOpenChange={(o) => !o && setAddCategory(null)}
                initialName={addCategory ?? ""}
                onCreated={(c) => {
                    setOpts((o) => ({ ...o, categories: [...o.categories, c] }));
                    set({ categoryId: c.id });
                }}
            />
        </>
    );
}

function ConfirmPass({ name, amount, currency }: { name: string; amount: string; currency: Currency }) {
    return (
        <>
            <dt className="text-tertiary">يُسلَّم إلى {name}</dt>
            <dd className="text-primary">
                <bdi className="num">
                    {amount} {currency === "IQD" ? "د.ع" : "$"}
                </bdi>
            </dd>
        </>
    );
}

function FullButton({ onPress, children }: { onPress: () => void; children: React.ReactNode }) {
    return (
        <Button size="md" color="link-color" className="self-start" onClick={onPress}>
            {children}
        </Button>
    );
}
