import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import Card from '../ui/Card';
import { CATEGORY_COLORS } from '../../utils/constants';
import { formatBytes } from '../../utils/formatters';

export default function FileTypeChart({ data = [] }) {
  const hasData = data.length > 0;

  return (
    <Card className="flex flex-col">
      <div className="mb-4">
        <h3 className="text-base font-semibold text-slate-900 dark:text-white">
          File Distribution
        </h3>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Breakdown by file category
        </p>
      </div>

      {!hasData ? (
        <div className="flex h-64 items-center justify-center text-sm text-slate-400">
          Upload files to see distribution analytics.
        </div>
      ) : (
        <div className="flex flex-1 flex-col items-center gap-4 sm:flex-row">
          <div className="h-52 w-full sm:w-1/2">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={data}
                  dataKey="count"
                  nameKey="category"
                  innerRadius={52}
                  outerRadius={78}
                  paddingAngle={3}
                >
                  {data.map((entry) => (
                    <Cell
                      key={entry.category}
                      fill={CATEGORY_COLORS[entry.category] || CATEGORY_COLORS.other}
                    />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{ borderRadius: '10px', fontSize: '12px' }}
                  formatter={(value, _name, item) => [
                    `${value} file(s) • ${formatBytes(item.payload.bytes)}`,
                    item.payload.category.toUpperCase(),
                  ]}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="w-full space-y-2.5 sm:w-1/2">
            {data.map((item) => (
              <div key={item.category} className="flex items-center justify-between text-xs">
                <span className="flex items-center gap-2 capitalize text-slate-700 dark:text-slate-300">
                  <span
                    className="h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: CATEGORY_COLORS[item.category] || CATEGORY_COLORS.other }}
                  />
                  {item.category}
                </span>
                <span className="font-medium text-slate-500 dark:text-slate-400">
                  {item.count} • {formatBytes(item.bytes)}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </Card>
  );
}
