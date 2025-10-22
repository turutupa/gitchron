import React, { useEffect, useMemo, useState } from "react";
import ReactCurse, { Text, useInput } from "react-curse";
import { ENTER, ESCAPE, theme } from "./constants";

type Props = {
  year?: number;
  month?: number; // 1-12
};

// Helper function to compare dates (year, month, day)
const isSameDay = (date1: Date, date2: Date): boolean => {
  return (
    date1.getFullYear() === date2.getFullYear() &&
    date1.getMonth() === date2.getMonth() &&
    date1.getDate() === date2.getDate()
  );
};

// Helper function to check if a date is before another
const isDateBefore = (date1: Date, date2: Date): boolean => {
  if (date1.getFullYear() !== date2.getFullYear()) {
    return date1.getFullYear() < date2.getFullYear();
  }
  if (date1.getMonth() !== date2.getMonth()) {
    return date1.getMonth() < date2.getMonth();
  }
  return date1.getDate() < date2.getDate();
};

export default function Calendar(props: Props) {
  const today = new Date();
  const initialYear = props.year ?? today.getFullYear();
  const initialMonth = props.month ? props.month - 1 : today.getMonth(); // 0-based

  const [year, setYear] = useState(initialYear);
  const [month, setMonth] = useState(initialMonth);
  const [selectedDay, setSelectedDay] = useState<number>(today.getDate());
  // Range selection states - store full dates instead of just day numbers
  const [rangeStart, setRangeStart] = useState<Date | null>(null);
  const [rangeEnd, setRangeEnd] = useState<Date | null>(null);
  // headerFocus: null = days focused, otherwise -2..2 as:
  // -2 prevYear, -1 prevMonth, 0 monthLabel, 1 nextMonth, 2 nextYear
  const [headerFocus, setHeaderFocus] = useState<number | null>(null);
  // track focused grid cell to avoid arithmetic glitches
  const [focusedRow, setFocusedRow] = useState(0);
  const [focusedCol, setFocusedCol] = useState(0);

  // compute month matrix: array of weeks, each week is 7 numbers (0 means empty)
  const weeks = useMemo(() => {
    const first = new Date(year, month, 1);
    const last = new Date(year, month + 1, 0);
    const firstWeekday = first.getDay(); // 0..6 (Sun..Sat)
    const daysInMonth = last.getDate();

    const rows: number[][] = [];
    let week: number[] = new Array(7).fill(0);
    let day = 1;

    // fill first week
    for (let d = firstWeekday; d < 7; d++) {
      week[d] = day++;
    }
    rows.push([...week]);

    while (day <= daysInMonth) {
      week = new Array(7).fill(0);
      for (let d = 0; d < 7 && day <= daysInMonth; d++) {
        week[d] = day++;
      }
      rows.push([...week]);
    }
    return rows;
  }, [year, month]);

  // helper: find row/col for a given day number (or null)
  const findPos = (day: number | null) => {
    if (!day) return null;
    for (let r = 0; r < weeks.length; r++) {
      for (let c = 0; c < 7; c++) {
        if (weeks[r]?.[c] === day) return { r, c };
      }
    }
    return null;
  };

  // Get current selected date as a Date object
  const getCurrentDate = (): Date => {
    return new Date(year, month, selectedDay);
  };

  // helper: check if a date is within the selected range
  const isInRange = (day: number): boolean => {
    if (!rangeStart) return false;

    // Create date object for the day in current month/year
    const currentDate = new Date(year, month, day);

    // If we have a full range, check if the date is between start and end
    if (rangeEnd) {
      // Ensure proper order comparison regardless of which was selected first
      const startDate = isDateBefore(rangeStart, rangeEnd)
        ? rangeStart
        : rangeEnd;
      const endDate = isDateBefore(rangeStart, rangeEnd)
        ? rangeEnd
        : rangeStart;

      // Check if current date is between start and end (inclusive)
      return (
        !isDateBefore(currentDate, startDate) &&
        !isDateBefore(endDate, currentDate)
      );
    }

    // If only range start is set, use selectedDay as preview end
    const currentSelectedDate = getCurrentDate();
    const startDate = isDateBefore(rangeStart, currentSelectedDate)
      ? rangeStart
      : currentSelectedDate;
    const endDate = isDateBefore(rangeStart, currentSelectedDate)
      ? currentSelectedDate
      : rangeStart;

    // Check if this day is between start and current selection (inclusive)
    return (
      !isDateBefore(currentDate, startDate) &&
      !isDateBefore(endDate, currentDate)
    );
  };

  // helper: check if a day is a range boundary (start or end)
  const isRangeBoundary = (day: number): boolean => {
    if (!rangeStart) return false;

    const currentDate = new Date(year, month, day);

    if (rangeEnd) {
      // Full range selected, check both boundaries
      return (
        isSameDay(currentDate, rangeStart) || isSameDay(currentDate, rangeEnd)
      );
    } else {
      // Range start only, check if it's the start boundary
      return isSameDay(currentDate, rangeStart);
    }
  };

  // keep focusedRow/Col in sync with selectedDay and weeks
  // run as an effect (not during render) to avoid render-time side-effects
  useEffect(() => {
    const p = findPos(selectedDay);
    if (p) {
      if (p.r !== focusedRow || p.c !== focusedCol) {
        setFocusedRow(p.r);
        setFocusedCol(p.c);
      }
      return;
    }

    // selectedDay not found in current weeks -> pick first available day in grid
    outer: for (let r = 0; r < weeks.length; r++) {
      for (let c = 0; c < 7; c++) {
        if (weeks[r][c]) {
          setFocusedRow(r);
          setFocusedCol(c);
          setSelectedDay(weeks[r][c]);
          break outer;
        }
      }
    }
  }, [weeks, selectedDay]);

  // helpers to change focused/selected day and month/year
  const clampSelected = (y: number, m: number, d: number) => {
    const last = new Date(y, m + 1, 0).getDate();
    if (d < 1) return 1;
    if (d > last) return last;
    return d;
  };

  const changeMonth = (delta: number) => {
    let ny = year;
    let nm = month + delta;
    if (nm < 0) {
      ny -= 1;
      nm = 11;
    } else if (nm > 11) {
      ny += 1;
      nm = 0;
    }
    setYear(ny);
    setMonth(nm);
    setSelectedDay((s) => clampSelected(ny, nm, s));
  };

  useInput(
    (input, key) => {
      // quit on 'q'
      if (input === "q") {
        ReactCurse.exit();
      }

      if (input === ESCAPE) {
        setRangeStart(null);
        setRangeEnd(null);
      }

      // Clear range selection with Escape key
      // normalize hjkl to arrow names
      const normalized =
        input === "h"
          ? "left"
          : input === "l"
          ? "right"
          : input === "k"
          ? "up"
          : input === "j"
          ? "down"
          : undefined;
      // prefer hjkl mapping, then key?.name, then try to detect ANSI escape sequences for arrows
      let name = normalized ?? key?.name;

      if (name === "escape" || key?.name === "escape") {
        if (rangeStart || rangeEnd) {
          setRangeStart(null);
          setRangeEnd(null);
          return;
        }
      }
      if (!name && typeof input === "string" && input.length > 0) {
        // common sequences: CSI ([) A/B/C/D or SS3 (O) A/B/C/D
        if (input.includes("[A") || input.includes("OA")) name = "up";
        else if (input.includes("[B") || input.includes("OB")) name = "down";
        else if (input.includes("[C") || input.includes("OC")) name = "right";
        else if (input.includes("[D") || input.includes("OD")) name = "left";
      }

      // if header is focused, handle header navigation
      if (headerFocus !== null) {
        if (name === "left") {
          setHeaderFocus((hf) => Math.max(-2, (hf ?? 0) - 1));
        } else if (name === "right") {
          setHeaderFocus((hf) => Math.min(2, (hf ?? 0) + 1));
        } else if (name === "down") {
          // move focus back to days
          setHeaderFocus(null);
        } else {
          // robust activation check: accept ENTER constant, common key names, or input chars
          const activated =
            name === ENTER ||
            name === "return" ||
            name === "enter" ||
            name === "space" ||
            input === " " ||
            input === "\r" ||
            input === "\n";
          if (activated) {
            // perform action depending on which chevron is focused
            if (headerFocus === -2) {
              // previous year
              changeMonth(-12);
            } else if (headerFocus === -1) {
              // previous month
              changeMonth(-1);
            } else if (headerFocus === 1) {
              // next month
              changeMonth(1);
            } else if (headerFocus === 2) {
              // next year
              changeMonth(12);
            }
            // keep headerFocus as-is so the chevron stays highlighted after activation
          }
        }
        return;
      }

      // Handle space bar for range selection
      if (input === " " || name === "space") {
        const currentDate = getCurrentDate();

        if (!rangeStart) {
          // Start range selection
          setRangeStart(currentDate);
          return;
        } else if (rangeStart && !rangeEnd) {
          // Complete range selection
          setRangeEnd(currentDate);
          return;
        } else if (rangeStart && rangeEnd) {
          // Clear existing range and start new selection
          setRangeStart(currentDate);
          setRangeEnd(null);
          return;
        }
      }

      // grid-aware navigation (compute target first, then set state once)
      if (name === "left") {
        let found = false;
        for (let r = focusedRow; r >= 0 && !found; r--) {
          const cStart = r === focusedRow ? focusedCol - 1 : 6;
          for (let c = cStart; c >= 0; c--) {
            const d = weeks[r]?.[c];
            if (d) {
              setFocusedRow(r);
              setFocusedCol(c);
              setSelectedDay(d);
              found = true;
              break;
            }
          }
        }
        if (!found) setHeaderFocus(-1);
      } else if (name === "right") {
        let found = false;
        for (let r = focusedRow; r < weeks.length && !found; r++) {
          const cStart = r === focusedRow ? focusedCol + 1 : 0;
          for (let c = cStart; c < 7; c++) {
            const d = weeks[r]?.[c];
            if (d) {
              setFocusedRow(r);
              setFocusedCol(c);
              setSelectedDay(d);
              found = true;
              break;
            }
          }
        }
        if (!found) setHeaderFocus(1);
      } else if (name === "up") {
        let found = false;
        for (let r = focusedRow - 1; r >= 0; r--) {
          const d = weeks[r]?.[focusedCol];
          if (d) {
            setFocusedRow(r);
            setSelectedDay(d);
            found = true;
            break;
          }
        }
        if (!found) setHeaderFocus(0);
      } else if (name === "down") {
        let found = false;
        for (let r = focusedRow + 1; r < weeks.length; r++) {
          const d = weeks[r]?.[focusedCol];
          if (d) {
            setFocusedRow(r);
            setSelectedDay(d);
            found = true;
            break;
          }
        }
        if (!found) setHeaderFocus(0);
      } else if (name === "pageup") changeMonth(-1);
      else if (name === "pagedown") changeMonth(1);
      else if (name === "home") setSelectedDay(1);
      else if (name === "end")
        setSelectedDay(new Date(year, month + 1, 0).getDate());
    },
    [
      year,
      month,
      selectedDay,
      headerFocus,
      focusedRow,
      focusedCol,
      rangeStart,
      rangeEnd,
    ]
  );

  // Improved helper to check if an empty cell is in range - now with special handling for month boundaries
  const isEmptyCellInRange = (
    row: number,
    col: number,
    wk: number[]
  ): boolean => {
    if (!rangeStart) return false;

    // Special case: empty cells in first row (row 0) are from the previous month
    // and should never be highlighted
    if (row === 0) return false;

    // Find the closest non-zero days to the left and right
    let leftDay = null;
    let rightDay = null;

    // Look left
    for (let c = col - 1; c >= 0; c--) {
      if (wk[c] > 0) {
        leftDay = wk[c];
        break;
      }
    }

    // Look right
    for (let c = col + 1; c < wk.length; c++) {
      if (wk[c] > 0) {
        rightDay = wk[c];
        break;
      }
    }

    // If we found days on both sides, check if they're both in the range
    // Make sure they're within the same week (important at month boundaries)
    if (leftDay && rightDay) {
      return isInRange(leftDay) && isInRange(rightDay);
    }

    return false;
  };

  // make a printable calendar (lines)
  const monthName = new Date(year, month).toLocaleString(undefined, {
    month: "long",
  });
  const header = `${monthName} ${year}`;
  const weekHeader = "Su Mo Tu We Th Fr Sa";

  const lines = useMemo(() => {
    const out: string[] = [];
    // double chevron = previous/next year ( « and » )
    // single chevron = previous/next month ( ‹ and › )
    const paddedHeader = `« ‹ ${header} › »`;
    out.push(paddedHeader);
    out.push(weekHeader);

    for (const wk of weeks) {
      // Use non-breaking spaces for padding so printed alignment matches the UI rendering
      const row = wk
        .map((d) => {
          if (!d) return "\u00A0\u00A0";
          return String(d).padStart(2, "\u00A0");
        })
        .join("\u00A0");
      out.push(row);
    }
    return out;
  }, [weeks, header, selectedDay]);

  // Render weekday header separately to avoid applying range highlighting to it
  const renderWeekHeader = () => {
    return (
      <Text block>
        {weekHeader.split("").map((ch, i) => (
          <Text key={`w-${i}`}>{ch}</Text>
        ))}
      </Text>
    );
  };

  return (
    // include range selection in the key so range changes remount the tree and clear terminal attrs
    <Text
      absolute
      x={10}
      y={10}
      key={`${year}-${month + 1}-${selectedDay}-${
        headerFocus ?? "days"
      }-${rangeStart}-${rangeEnd}`}
    >
      {/* header (chevrons + month year) rendered as discrete parts so we can focus chevrons or the label */}
      <Text block>
        {/* prev year chevron » index -2 */}
        <Text
          background={headerFocus === -2 ? theme.green : undefined}
          color={headerFocus === -2 ? theme.black : undefined}
        >
          «
        </Text>
        <Text> </Text>
        {/* prev month chevron » index -1 */}
        <Text
          background={headerFocus === -1 ? theme.green : undefined}
          color={headerFocus === -1 ? theme.black : undefined}
        >
          ‹
        </Text>
        <Text> </Text>
        {/* month label » index 0 (highlight whole label when focused) */}
        <Text
          background={headerFocus === 0 ? theme.green : undefined}
          color={headerFocus === 0 ? theme.black : undefined}
        >
          {header}
        </Text>
        <Text> </Text>
        {/* next month chevron » index 1 */}
        <Text
          background={headerFocus === 1 ? theme.green : undefined}
          color={headerFocus === 1 ? theme.black : undefined}
        >
          ›
        </Text>
        <Text> </Text>
        {/* next year chevron » index 2 */}
        <Text
          background={headerFocus === 2 ? theme.green : undefined}
          color={headerFocus === 2 ? theme.black : undefined}
        >
          »
        </Text>
      </Text>
      {/* weekday header - use separate renderer to avoid range highlighting */}
      {renderWeekHeader()}
      {/* calendar rows rendered from weeks to preserve column alignment */}
      {weeks.map((wk, rIdx) => {
        // if header is focused we don't highlight any day
        const selIndex =
          headerFocus === null ? wk.findIndex((d) => d === selectedDay) : -1;

        return (
          <Text
            block
            key={`r-${rIdx}-${selectedDay}-${
              headerFocus ?? "days"
            }-${rangeStart}-${rangeEnd}`}
          >
            {wk.map((day, colIdx) => {
              // Format the day number as a fixed-width string
              const cellText = day
                ? String(day).padStart(2, "\u00A0")
                : "\u00A0\u00A0";
              const isSelected = colIdx === selIndex;

              // Determine cell styling based on selection and range
              let cellBg = undefined;
              let cellColor = undefined;

              // Handle range styling (including empty cells)
              if (day && isRangeBoundary(day)) {
                // Range boundary (start or end) - green
                cellBg = theme.green;
                cellColor = theme.black;
              } else if (
                (day && isInRange(day)) ||
                (!day && isEmptyCellInRange(rIdx, colIdx, wk))
              ) {
                // Day within range or empty cell between range days - brightGreen
                cellBg = theme.brightGreen;
                cellColor = theme.black;
              }

              // Selected day highlighting takes precedence
              if (isSelected && headerFocus === null) {
                cellBg = theme.green;
                cellColor = theme.black;
              }

              // For each cell in the row:
              return (
                <React.Fragment key={`cell-${rIdx}-${colIdx}`}>
                  {/* Add separator before each cell except the first */}
                  {colIdx > 0 && (
                    <Text
                      background={
                        rangeStart &&
                        wk[colIdx - 1] > 0 && // Only highlight spaces between actual days (non-zero)
                        wk[colIdx] > 0 && // Don't highlight spaces adjacent to empty cells
                        isInRange(wk[colIdx - 1]) &&
                        isInRange(wk[colIdx])
                          ? theme.brightGreen
                          : undefined
                      }
                      color={
                        rangeStart &&
                        wk[colIdx - 1] > 0 && // Same checks for color
                        wk[colIdx] > 0 &&
                        isInRange(wk[colIdx - 1]) &&
                        isInRange(wk[colIdx])
                          ? theme.black
                          : undefined
                      }
                    >
                      {"\u00A0"}
                    </Text>
                  )}

                  {/* Each cell can be selected independently */}
                  <Text background={cellBg} color={cellColor}>
                    {cellText}
                  </Text>
                </React.Fragment>
              );
            })}
          </Text>
        );
      })}
    </Text>
  );
}
