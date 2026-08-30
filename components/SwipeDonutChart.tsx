import React, { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, G, Path } from 'react-native-svg';
import { colors, spacing, typography } from '../lib/theme';

type Slice = {
  key: string;
  label: string;
  value: number;
  color: string;
};

interface SwipeDonutChartProps {
  liked: number;
  meh: number;
  total: number;
  matchCount?: number;
  showMatch?: boolean;
  size?: number;
}

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function describeArc(
  cx: number,
  cy: number,
  r: number,
  startAngle: number,
  endAngle: number,
) {
  const start = polarToCartesian(cx, cy, r, endAngle);
  const end = polarToCartesian(cx, cy, r, startAngle);
  const largeArc = endAngle - startAngle > 180 ? 1 : 0;
  return `M ${start.x} ${start.y} A ${r} ${r} 0 ${largeArc} 0 ${end.x} ${end.y}`;
}

export function SwipeDonutChart({
  liked,
  meh,
  total,
  matchCount = 0,
  showMatch = false,
  size = 148,
}: SwipeDonutChartProps) {
  const strokeWidth = 22;
  const radius = (size - strokeWidth) / 2;
  const cx = size / 2;
  const cy = size / 2;

  const slices = useMemo<Slice[]>(() => {
    return [
      { key: 'liked', label: '好き', value: liked, color: colors.like },
      { key: 'meh', label: 'イマイチ', value: meh, color: colors.dislike },
    ].filter((s) => s.value > 0);
  }, [liked, meh]);

  const arcs = useMemo(() => {
    if (total <= 0 || slices.length === 0) return [];

    // Full circle edge case: single slice
    if (slices.length === 1) {
      return [
        {
          key: slices[0].key,
          color: slices[0].color,
          full: true as const,
        },
      ];
    }

    let angle = 0;
    const gap = 2; // degrees between slices
    const usable = 360 - gap * slices.length;

    return slices.map((slice) => {
      const sweep = (slice.value / total) * usable;
      const start = angle;
      const end = angle + sweep;
      angle = end + gap;
      return {
        key: slice.key,
        color: slice.color,
        full: false as const,
        d: describeArc(cx, cy, radius, start, end),
      };
    });
  }, [slices, total, cx, cy, radius]);

  const likedPct = total > 0 ? Math.round((liked / total) * 100) : 0;
  const mehPct = total > 0 ? Math.round((meh / total) * 100) : 0;

  return (
    <View style={styles.row}>
      <View style={[styles.chartWrap, { width: size, height: size }]}>
        <Svg width={size} height={size}>
          <Circle
            cx={cx}
            cy={cy}
            r={radius}
            stroke={colors.border}
            strokeWidth={strokeWidth}
            fill="none"
          />
          <G>
            {arcs.map((arc) =>
              arc.full ? (
                <Circle
                  key={arc.key}
                  cx={cx}
                  cy={cy}
                  r={radius}
                  stroke={arc.color}
                  strokeWidth={strokeWidth}
                  fill="none"
                />
              ) : (
                <Path
                  key={arc.key}
                  d={arc.d}
                  stroke={arc.color}
                  strokeWidth={strokeWidth}
                  strokeLinecap="butt"
                  fill="none"
                />
              ),
            )}
          </G>
        </Svg>
        <View style={styles.centerLabel} pointerEvents="none">
          <Text style={styles.centerNumber}>{total}</Text>
          <Text style={styles.centerCaption}>スワイプ</Text>
        </View>
      </View>

      <View style={styles.legend}>
        <View style={styles.legendItem}>
          <View style={[styles.swatch, { backgroundColor: colors.like }]} />
          <View style={styles.legendText}>
            <Text style={styles.legendLabel}>好き</Text>
            <Text style={styles.legendValue}>
              {liked}
              <Text style={styles.legendPct}>  {likedPct}%</Text>
            </Text>
          </View>
        </View>
        <View style={styles.legendItem}>
          <View style={[styles.swatch, { backgroundColor: colors.dislike }]} />
          <View style={styles.legendText}>
            <Text style={styles.legendLabel}>イマイチ</Text>
            <Text style={styles.legendValue}>
              {meh}
              <Text style={styles.legendPct}>  {mehPct}%</Text>
            </Text>
          </View>
        </View>
        {showMatch ? (
          <View style={styles.legendItem}>
            <View style={[styles.swatch, { backgroundColor: colors.primaryLight }]} />
            <View style={styles.legendText}>
              <Text style={styles.legendLabel}>マッチ</Text>
              <Text style={[styles.legendValue, { color: colors.like }]}>{matchCount}</Text>
            </View>
          </View>
        ) : null}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
  },
  chartWrap: {
    position: 'relative',
    alignItems: 'center',
    justifyContent: 'center',
  },
  centerLabel: {
    ...StyleSheet.absoluteFill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  centerNumber: {
    fontFamily: 'NotoSansJP_300Light',
    fontSize: 28,
    color: colors.text,
    lineHeight: 34,
  },
  centerCaption: {
    ...typography.caption,
    color: colors.textMuted,
    marginTop: 2,
  },
  legend: {
    flex: 1,
    gap: spacing.md,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  swatch: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  legendText: {
    flex: 1,
    gap: 2,
  },
  legendLabel: {
    ...typography.caption,
    color: colors.textMuted,
  },
  legendValue: {
    fontFamily: 'NotoSansJP_500Medium',
    fontSize: 18,
    color: colors.text,
  },
  legendPct: {
    fontFamily: 'NotoSansJP_300Light',
    fontSize: 14,
    color: colors.textSecondary,
  },
});
