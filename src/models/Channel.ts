import mongoose, { Schema, type InferSchemaType } from "mongoose";

const ChannelSchema = new Schema(
  {
    workspaceId: { type: Schema.Types.ObjectId, ref: "Workspace", index: true },
    name: { type: String, required: true },
    description: { type: String },
    isPrivate: { type: Boolean, default: false },
  },
  { timestamps: true }
);

ChannelSchema.index({ workspaceId: 1, name: 1 }, { unique: true });

export type Channel = InferSchemaType<typeof ChannelSchema>;

export default mongoose.models.Channel || mongoose.model("Channel", ChannelSchema);
