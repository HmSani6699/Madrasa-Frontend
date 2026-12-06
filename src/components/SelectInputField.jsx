import React from "react";

const SelectInputField = ({
  title,
  value,
  setValue,
  options,
  required,
  type,
  bgColor,
  placeholder,
}) => {
  return (
    <div className="w-full">
      <label className="text-sm font-bold text-slate-700 dark:text-slate-700 mb-2 block ">
        {title} {required && <span className="text-red-500">*</span>}
      </label>
      <select
        type={type || "text"}
        required={required || false}
        value={value}
        onChange={(e) => setValue(e.target.value)}
        className={`w-full px-4 py-1.5 ${bgColor || "bg-[#fff] dark:bg-[#fff]"} border border-slate-200 dark:border-slate-200 text-slate-900 dark:text-slate-900 rounded-[6px] outline-none focus:outline-none focus:ring-1 focus:ring-[#1C7D5A] focus:border-[#1C7D5A] transition-all`}
      >
        <option value="">{placeholder || "--Select--"}</option>

        {options?.map((item, i) => (
          <option key={i} value={item?.value}>{item?.label || item?.value}</option>
        ))}
      </select>
    </div>
  );
};

export default SelectInputField;
