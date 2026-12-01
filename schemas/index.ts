import * as z from "zod"

export const LoginSchema = z.object({
  email: z.string().email({ message: "Email is required!" }),
  password: z.string().min(1, { message: "Password is required!" }),
})

export const RegisterSchema = z.object({
  name: z.string().min(1, { message: "Name is required!" }),
  email: z.string().email({ message: "Email is required!" }),
  password: z.string().min(8, { message: "Minimum 8 characters!" }),
})

const phoneRegex = new RegExp(
  /^([+]?[\s0-9]+)?(\d{3}|[(]?[0-9]+[)])?([-]?[\s]?[0-9])+$/
)

const schema = z.object({
  phone: z.string().regex(phoneRegex, "Invalid Number!"),
})

// export const CheckoutSchema = z.object({
//   name: z.string().min(1, "Name is required"),
//   phone: z.string().min(1, "Phone number is required"),
//   email: z.string().email("Invalid email address"),
//   region: z.string().min(1, "Region is required"),
//   city: z.string().min(1, "City is required"),
//   unknownCity: z.string().optional(),
//   address: z.string().min(1, "Address is required"),
//   deliveryMethod: z.string().min(1, "Delivery method is required"),
//   specialNotes: z.string().optional(), // New field for special notes
//   pickupOption: z.string().optional(), // Add pickupOption as optional
//   whatsappOptIn: z.boolean().refine((val) => val, {
//     message: "You must agree to receive WhatsApp updates",
//   }),
// })

export const CheckoutSchema = z
  .object({
    name: z
      .string()
      .min(1, "Name is required")
      .min(2, "Name must be at least 2 characters")
      .max(100, "Name must not exceed 100 characters")
      .regex(
        /^[a-zA-Z\s'-]+$/,
        "Name can only contain letters, spaces, hyphens, and apostrophes"
      ),

    phone: z
      .string()
      .min(1, "Phone number is required")
      .regex(/^[\d\s\-\+\(\)]+$/, "Invalid phone number format")
      .min(10, "Phone number must be at least 10 digits"),

    email: z
      .string()
      .min(1, "Email is required")
      .email("Please enter a valid email address")
      .toLowerCase(),

    region: z.string().min(1, "Please select a region"),

    city: z.string().min(1, "Please select a city"),

    unknownCity: z.string().optional(),

    address: z
      .string()
      .min(1, "Delivery address is required")
      .min(5, "Please provide a more detailed address")
      .max(500, "Address must not exceed 500 characters"),

    deliveryMethod: z.string().min(1, "Please select a delivery method"),

    specialNotes: z
      .string()
      .max(1000, "Special notes must not exceed 1000 characters")
      .optional(),

    pickupOption: z.string().optional(),

    whatsappOptIn: z.boolean().default(false),
  })
  .superRefine((data, ctx) => {
    // Validate unknownCity when "Unknown Location" is selected
    if (data.city === "Unknown Location") {
      if (!data.unknownCity || data.unknownCity.trim() === "") {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Please enter your city name",
          path: ["unknownCity"],
        })
      } else if (data.unknownCity.length < 2) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "City name must be at least 2 characters",
          path: ["unknownCity"],
        })
      }
    }

    // Validate pickupOption when "schedule-pickup" is selected
    if (data.deliveryMethod === "schedule-pickup") {
      if (!data.pickupOption || data.pickupOption.trim() === "") {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Please select a pickup location.",
          path: ["pickupOption"],
        })
      }
    }

    // Optional: Enforce WhatsApp opt-in (remove if you want it to be truly optional)
    if (!data.whatsappOptIn) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Please agree to receive order updates via WhatsApp",
        path: ["whatsappOptIn"],
      })
    }
  })

export const DeliveryMethodSchema = z.object({
  address: z.string().min(1, "Address is required"),
  region: z.string().min(1, "Region is required"),
  city: z.string().min(1, "City is required"),
  deliveryMethod: z.string().min(1, "Delivery method is required"),
  pickupOption: z.string().optional(),
})

export const ShippingInfoMethodSchema = z.object({
  name: z.string().min(1, "Address is required"),
  address: z.string().min(1, "Address is required"),
  region: z.string().min(1, "Region is required"),
  city: z.string().min(1, "City is required"),
})

export const PaymentRadioSchema = z.object({
  type: z.enum(["momo-pay", "credit-debit", "cash-on-delivery"], {
    error: "You need to select a payment type.",
  }),
})

export const DeliveryRadioSchema = z.object({
  deliveryMethod: z.enum(
    ["wednesday-delivery", "saturday-delivery", "dzorwulu", "dubois", ""],
    {
      error: "You need to select a delivery method.",
    }
  ),

  // deliveryMethod: z.string().min(1, "You must select a delivery method."),
  // pickupOption: z.string().optional(),
})

export const DriverRadioSchema = z.object({
  dispatchRider: z.enum(
    ["pick-up", "Nana Kwame", "John Doe", "Kwaku D", "Julius Oppong"],
    {
      error: "You need to select a dispatch rider.",
    }
  ),
})

export const AddProductSchema = z.object({
  title: z.string().min(2, { message: "Title is required!" }),
  description: z.string().min(5, { message: "Description is required!" }),
  discount: z.coerce.number().optional(),
  imageUrl: z.string().optional(),
  images: z
    .array(
      z.object({
        productImageUrl: z.string(),
        publicId: z.string(),
      })
    )
    .optional(),
  categoryName: z.string().min(1, { message: "Category is required!" }),
  isInStock: z.string(),
  quantity: z.coerce.number().positive().optional(),
  variants: z.array(
    z.object({
      weight: z.coerce.number().positive().optional(),
      price: z.coerce.number().positive().optional(),
      unit: z.string(),
      quantity: z.coerce.number().positive().optional(),
    })
  ),
})

// export const AddProductSchema = z.object({
//   title: z.string().min(2, { message: "Title is required!" }),
//   description: z.string().min(5, { message: "Description is required!" }),
//   discount: z.coerce.number().optional(),
//   imageUrl: z.string(),
//   images: z
//     .array(
//       z.object({
//         productImageUrl: z.string(),
//         publicId: z.string(),
//       })
//     )
//     .optional(),
//   price: z.coerce.number().positive().optional(),
//   weight: z.coerce.number().positive().optional(),
//   unit: z.string(),
//   categoryName: z.string().min(1, { message: "Category is required!" }),
//   quantity: z.coerce.number().positive().optional(),
//   isInStock: z.string(),
//   variants: z.array(
//     z.object({
//       weight: z.number().positive("Weight must be greater than 0"),
//       price: z.number().positive("Price must be greater than 0"),
//       unit: z.string().min(1, "Unit is required"),
//       quantity: z.number().int().positive("Quantity must be greater than 0"),
//     })
//   ),
// })

export const UpdateStatusSchema = z.object({
  status: z.enum([
    "processing",
    "confirmed",
    "in-transit",
    "delivered",
    "cancelled",
  ]),
  paymentAction: z.string().optional(),
  dispatchRider: z
    .union([
      z.string(),
      z.object({
        fullName: z.string().optional(),
        phone: z.string().optional(),
      }),
    ])
    .optional(),
})

export const SearchSchema = z.object({
  search: z.string(),
})

export const AddImagesSchema = z.object({
  images: z.array(
    z.object({
      url: z.string().url(),
      publicId: z.string(),
    })
  ),
})

const ProductImageSchema = z.object({
  productImageUrl: z.string().url(), // URL validation for the image
  publicId: z.string(), // ID for managing the image
})

export const ImageSchema = z.object({
  images: z.string().url(), // URL validation for the image
})

export const CreditSchema = z
  .object({
    email: z.string().email("Invalid email address").nullable().optional(), // Allow null or undefined
    phone: z
      .string()
      .regex(/^[0-9]{10,15}$/, "Invalid phone number")
      .nullable()
      .optional(), // Allow null or undefined
    amount: z.string().optional(),
    // amount: z.coerce.number(),
  })
  .refine((data) => data.email || data.phone, {
    message: "Either email or phone number must be provided",
    path: ["email"], // Show the error on the email field
  })

export const EditOrderDetailSchema = z.object({
  deliveryMethod: z.string(),
  paymentAction: z.string(),
  deliveryDate: z.string(),
})

export const PaymentActionSchema = z.object({
  paymentAction: z.string(),
})

// export const EditProductAdminSchema = z.object({
//   description: z.string(),
//   title: z.string(),
//   categoryName: z.string(),

//   partner: z
//     .object({
//       id: z.string(),
//       brand: z.string(),
//       owner: z.string().optional(),
//       phone: z.string(),
//     })
//     .optional()
//     .nullable(),

//   // partner: z
//   //   .union([
//   //     z.string(),
//   //     z.object({
//   //       brand: z.string().optional(),
//   //       owner: z.string().optional(),
//   //       phone: z.string().optional(),
//   //     }),
//   //   ])
//   //   .optional(),

//   discount: z.coerce.number().optional(),
//   quantity: z.coerce.number().min(0), // Allow 0 or positive numbers
//   isInStock: z.string().optional(),
//   variants: z
//     .array(
//       z.object({
//         price: z.coerce.number().positive(),
//         weight: z.coerce.number().positive().optional(),
//         unit: z.string().optional(),
//       })
//     )
//     .nonempty("At least one variation is required"),
// })

// In your schema file
// schemas/index.ts

// schemas/index.ts
export const EditProductAdminSchema = z.object({
  title: z.string().min(1, "Title is required"),
  categoryName: z.string().min(1, "Category is required"),
  partnerId: z.string().nullable().optional(),
  price: z.number().nullable().optional(),
  discount: z.number().nullable().optional(),
  quantity: z.number().min(0, "Quantity cannot be negative"),
  isInStock: z.enum(["in-stock", "out-of-stock"]),
  description: z.string().min(1, "Description is required"),
  changeNote: z.string().optional(),
  variants: z.array(
    z.object({
      price: z.number().min(0, "Price must be positive"),
      weight: z.number().nullable().optional(),
      unit: z.string().nullable().optional(),
      discountedPrice: z.number().nullable().optional(),
    })
  ),
})

// export const EditProductAdminSchema = z.object({
//   title: z.string().min(1, "Title is required"),
//   categoryName: z.string().min(1, "Category is required"),
//   partnerId: z.string().optional(),
//   price: z.number().optional(),
//   discount: z.number().optional(),
//   quantity: z.number().min(0, "Quantity cannot be negative"),
//   isInStock: z.enum(["in-stock", "out-of-stock"]),
//   description: z.string().min(1, "Description is required"),
//   changeNote: z.string().optional(),
//   variants: z.array(
//     z.object({
//       price: z.number().min(0, "Price must be positive"),
//       weight: z.number().optional(),
//       unit: z.string().optional(),
//       discountedPrice: z.number().optional(),
//     })
//   ),
// })

export const EditProductSchema = z.object({
  title: z.string().optional(),
  description: z
    .string()
    .min(5, { message: "Description is required!" })
    .optional(),
  discount: z.coerce.number().optional(),
  price: z.coerce.number().positive().optional(),
  weight: z.coerce.number().optional(),
  unit: z.string(),
  quantity: z.coerce.number().positive().optional(),
  isInStock: z.string().optional(),
  variants: z
    .array(
      z.object({
        price: z.coerce.number().positive(),
        weight: z.coerce.number().positive().optional(),
        unit: z.string().optional(),
      })
    )
    .nonempty("At least one variation is required"),
})

export const AddCityandFeeSchema = z.object({
  city: z.string().min(1, { message: "City is required!" }),
  deliveryFee: z.coerce.number(),
  region: z.string().min(1, { message: "Region is required!" }),
})

export const UpdateCityandFeeSchema = z.object({
  city: z.string().min(1, { message: "City is required!" }),
  deliveryFee: z.coerce.number(),
  region: z.string().min(1, { message: "Region is required!" }),
})

export const UpdateRiderSchema = z.object({
  firstName: z.string().nonempty("First Name is required"),
  lastName: z.string().nonempty("Last Name is required"),
  phone: z
    .string()
    .nonempty("Phone number is required")
    .regex(/^\d+$/, "Phone must be numeric"),
  gender: z.string().optional(),
})

export const StaffSchema = z.object({
  fullName: z.string().min(1, { message: "Name is required!" }),
  jobTitle: z.string().min(1, { message: "Job Title is required!" }),
  role: z.string().min(1, { message: "Role is required!" }),
  email: z.string().email().or(z.literal("")).optional(),
  phone: z.string().regex(phoneRegex, "Invalid Number!"),
  newOrderAlerts: z.boolean().optional(),
})

export const EditNotesSchema = z.object({
  specialNotes: z.string().optional(),
})

export const AddPartnerSchema = z.object({
  brand: z.string().min(1, { message: "Brand is required!" }),
  owner: z.string().optional(),
  phone: z.string().regex(phoneRegex, "Invalid Number!"),
})

export const AddLocationSchema = z.object({
  region: z.string().optional(),
  city: z.string().optional(),
  address: z.string().min(1, { message: "Address is required!" }),
})

export const AddOrderSchema = z.object({
  name: z.string().min(1, { message: "Name is required!" }),
  email: z.string().email({ message: "Email is required!" }),
  region: z.string().min(2, { message: "Region is required!" }),
  city: z.string().min(2, { message: "City is required!" }),
  address: z.string().min(5, { message: "Address is required!" }),
  phone: z.string().regex(phoneRegex, "Invalid Number!"),
  deliveryMethod: z
    .string()
    .min(1, { message: "Delivery method is required!" }),
})

export const stepOneSchema = z.object({
  title: z.string().min(2, { message: "Title is required!" }),
  description: z.string().min(5, { message: "Description is required!" }),
  categoryName: z.string().min(1, { message: "Category is required!" }),
  discount: z.coerce.number().optional(),
  isInStock: z.string(),
  quantity: z.coerce.number().positive().optional(),
  partner: z
    .object({
      id: z.string(),
      brand: z.string(),
      owner: z.string().optional(),
      phone: z.string(),
    })
    .optional()
    .nullable(),
})

export const stepTwoSchema = z.object({
  variants: z
    .array(
      z.object({
        price: z.coerce.number().positive(),
        weight: z.coerce.number().positive().optional(),
        unit: z.string().optional(),
      })
    )
    .nonempty("At least one variation is required"),
})

export const stepThreeSchema = z.object({
  imageUrl: z.string().optional(),
  images: z
    .array(
      z.object({
        productImageUrl: z.string(),
        publicId: z.string(),
      })
    )
    .optional(),
})

export const editDeliveryMethod = z.object({
  address: z.string().optional(),
  city: z.string().optional(),
  region: z.string().optional(),
  deliveryMethod: z.string(),
  deliveryFee: z.coerce.number(),
  pickupOption: z.string().optional(), // Add pickupOption field
})
