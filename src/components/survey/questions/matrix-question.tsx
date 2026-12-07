import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { ChevronLeft, ChevronRight } from "@untitledui/icons";
import { cx } from "@/utils/cx";
import { useSurveyCopy } from "../survey-context";
import type { MatrixQuestion } from "../survey-types";
import { AUTO_ADVANCE_MS } from "./question-keys";
import type { QuestionInputProps } from "./question-input-types";

/** Rating shown in a column heading: 1 for the first column, 2 for the next, and so on. */
const ratingFor = (index: number) => index + 1;

/** Spoken name for a column, e.g. "4, Satisfied" or just "4" when the column has no label. */
const columnName = (index: number, label: string) => (label.trim() ? `${ratingFor(index)}, ${label}` : String(ratingFor(index)));

/**
 * Rate several items on one numbered scale (1, 2, 3, 4, 5...). Each row is a radio
 * group: pick one rating per row. Wide layouts show a grid with the rating in each
 * column heading; narrow layouts show one row at a time and move to the next row
 * after each pick. The whole matrix counts as a single question in "3 of 5".
 */
export const MatrixInput = ({ question, value, onChange, labelId, messageId }: QuestionInputProps<MatrixQuestion, Record<string, string>>) => {
    const { copy } = useSurveyCopy();
    const answers = value ?? {};
    const firstOpen = question.rows.findIndex((r) => !answers[r.id]);
    const [rowIndex, setRowIndex] = useState(firstOpen === -1 ? 0 : firstOpen);
    const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
    useEffect(() => () => clearTimeout(timer.current), []);

    const pick = (rowId: string, columnId: string, stepOn: boolean) => {
        const next = { ...answers, [rowId]: columnId };
        onChange(next);
        if (stepOn) {
            clearTimeout(timer.current);
            timer.current = setTimeout(() => {
                const nextOpen = question.rows.findIndex((r) => !next[r.id]);
                if (nextOpen !== -1) setRowIndex(nextOpen);
            }, AUTO_ADVANCE_MS);
        }
    };

    const row = question.rows[rowIndex];
    const groupName = (rowId: string, layout: string) => `${labelId}-${layout}-${rowId}`;

    return (
        <div aria-describedby={messageId}>
            {/* Wide: grid of radio buttons, rating in each column heading */}
            <table className="hidden w-full table-fixed border-collapse @xl/survey:table" aria-labelledby={labelId}>
                <thead>
                    <tr>
                        <td className="w-2/5" />
                        {question.columns.map((c, i) => (
                            <th key={c.id} scope="col" className="px-1 pb-3 text-center align-top">
                                <span className="block text-lg font-semibold text-primary">{ratingFor(i)}</span>
                                {c.label.trim() && <span className="mt-0.5 block text-xs leading-tight font-medium text-tertiary">{c.label}</span>}
                            </th>
                        ))}
                    </tr>
                </thead>
                <tbody>
                    {question.rows.map((r) => (
                        <tr key={r.id} role="radiogroup" aria-label={r.label} className="border-t border-secondary">
                            <th scope="row" className="py-3 pr-4 text-left text-md font-medium text-primary">
                                {r.label}
                            </th>
                            {question.columns.map((c, i) => (
                                <td key={c.id} className="p-0 text-center">
                                    <RadioCell
                                        name={groupName(r.id, "grid")}
                                        ariaLabel={columnName(i, c.label)}
                                        isSelected={answers[r.id] === c.id}
                                        onSelect={() => pick(r.id, c.id, false)}
                                    />
                                </td>
                            ))}
                        </tr>
                    ))}
                </tbody>
            </table>

            {/* Narrow: one row at a time */}
            <div className="flex flex-col gap-3 @xl/survey:hidden">
                <div className="flex items-center justify-between gap-2">
                    <p className="text-lg font-semibold text-primary" id={`${labelId}-row`}>
                        {row.label}
                    </p>
                    <div className="flex shrink-0 items-center gap-1 text-sm text-tertiary">
                        <StepButton label={copy.previousQuestion} disabled={rowIndex === 0} onPress={() => setRowIndex((i) => i - 1)}>
                            <ChevronLeft className="size-5" aria-hidden="true" />
                        </StepButton>
                        <span aria-live="polite">{copy.rowPosition(rowIndex + 1, question.rows.length)}</span>
                        <StepButton label={copy.nextQuestion} disabled={rowIndex === question.rows.length - 1} onPress={() => setRowIndex((i) => i + 1)}>
                            <ChevronRight className="size-5" aria-hidden="true" />
                        </StepButton>
                    </div>
                </div>
                <div role="radiogroup" aria-labelledby={`${labelId} ${labelId}-row`} className="flex flex-col gap-2">
                    {question.columns.map((c, i) => (
                        <RadioRow
                            key={c.id}
                            name={groupName(row.id, "list")}
                            rating={ratingFor(i)}
                            label={c.label}
                            isSelected={answers[row.id] === c.id}
                            onSelect={() => pick(row.id, c.id, true)}
                        />
                    ))}
                </div>
                <div className="flex justify-center gap-1.5" aria-hidden="true">
                    {question.rows.map((r, i) => (
                        <span
                            key={r.id}
                            className={cx("size-2 rounded-full", i === rowIndex ? "bg-brand-solid" : answers[r.id] ? "bg-fg-quaternary" : "bg-quaternary")}
                        />
                    ))}
                </div>
            </div>
        </div>
    );
};

// ─── Radio pieces ────────────────────────────────────────────────────────────

/** The visible circle. Selected shows a brand ring with a filled dot, never colour alone. */
const RadioDot = ({ isSelected }: { isSelected: boolean }) => (
    <span
        aria-hidden="true"
        className={cx(
            "flex size-6 shrink-0 items-center justify-center rounded-full bg-primary ring-inset transition duration-100 ease-linear",
            "peer-focus-visible:ring-offset-2 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-brand",
            isSelected ? "ring-2 ring-brand-solid" : "ring-1 ring-primary group-hover:ring-2 group-hover:ring-brand",
        )}
    >
        <span className={cx("size-3 rounded-full bg-brand-solid transition duration-100 ease-linear", isSelected ? "scale-100" : "scale-0")} />
    </span>
);

interface RadioProps {
    name: string;
    isSelected: boolean;
    onSelect: () => void;
}

/**
 * One cell of the grid. A native radio input under the hood, so arrow keys move
 * across a row and Tab moves between rows. The whole cell is the hit area.
 */
const RadioCell = ({ name, ariaLabel, isSelected, onSelect }: RadioProps & { ariaLabel: string }) => (
    <label className="group flex min-h-12 w-full cursor-pointer items-center justify-center py-2">
        <input type="radio" name={name} aria-label={ariaLabel} checked={isSelected} onChange={onSelect} className="peer sr-only" />
        <RadioDot isSelected={isSelected} />
    </label>
);

/** A full-width radio option for narrow layouts: circle, rating and label. */
const RadioRow = ({ name, rating, label, isSelected, onSelect }: RadioProps & { rating: number; label: string }) => (
    <label
        className={cx(
            "group flex min-h-12 cursor-pointer items-center gap-3 rounded-xl bg-primary px-4 py-3 ring-1 ring-primary transition duration-100 ease-linear ring-inset",
            isSelected ? "bg-brand-primary ring-2 ring-brand-solid" : "hover:bg-primary_hover",
        )}
    >
        <input type="radio" name={name} checked={isSelected} onChange={onSelect} className="peer sr-only" />
        <RadioDot isSelected={isSelected} />
        <span className="w-5 shrink-0 text-center text-md font-semibold text-primary">{rating}</span>
        {label.trim() && <span className="min-w-0 flex-1 text-md font-medium text-secondary">{label}</span>}
    </label>
);

const StepButton = ({ label, disabled, onPress, children }: { label: string; disabled: boolean; onPress: () => void; children: ReactNode }) => (
    <button
        type="button"
        aria-label={label}
        disabled={disabled}
        onClick={onPress}
        className="flex size-10 cursor-pointer items-center justify-center rounded-lg text-fg-quaternary outline-hidden hover:bg-primary_hover focus-visible:ring-2 focus-visible:ring-brand disabled:cursor-not-allowed disabled:opacity-30"
    >
        {children}
    </button>
);
