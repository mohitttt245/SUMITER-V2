import { Schema } from 'mongoose';
export const platformRoles = [
  'super_admin',
  'operations_admin',
  'catalogue_manager',
  'support_agent',
];
export const businessRoles = ['owner', 'manager', 'sales_staff'];
const ref = (model, required = true) => ({ type: Schema.Types.ObjectId, ref: model, required });
const required = { type: String, required: true, trim: true };
const secret = { type: String, select: false, required: true };
const choice = (values, initial) => ({
  type: String,
  enum: values,
  required: true,
  default: initial,
});
const address = new Schema(
  {
    line1: required,
    line2: String,
    city: required,
    state: required,
    pin: { ...required, match: /^[1-9]\d{5}$/ },
  },
  { _id: false },
);
const company = {
  businessName: required,
  businessType: required,
  address: { type: address, required: true },
  gstin: String,
};
const identity = {
  normalizedEmail: required,
  normalizedMobile: { ...required, match: /^\+91[6-9]\d{9}$/ },
  fullName: required,
};
const staffLimit = {
  type: Number,
  min: 0,
  max: 10000,
  required: true,
  validate: Number.isInteger,
  default: 5,
};
const expiresAt = { type: Date, required: true };
const ttl = [{ expiresAt: 1 }, { expireAfterSeconds: 0 }];
const unique = { unique: true };
const pending = { unique: true, partialFilterExpression: { status: 'pending' } };
const status = choice(['active', 'suspended'], 'active');
export function createModels(connection) {
  const define = (name, collection, fields, indexes = []) => {
    if (connection.models[name]) return connection.models[name];
    const schema = new Schema(fields, {
      strict: 'throw',
      timestamps: true,
      versionKey: false,
      autoIndex: false,
      autoCreate: false,
    });
    for (const [spec, opts] of indexes) schema.index(spec, opts);
    return connection.model(name, schema, collection);
  };
  return {
    User: define(
      'User',
      'users',
      {
        ...identity,
        normalizedMobile: {
          type: String,
          match: /^\+91[6-9]\d{9}$/,
          required() {
            return this.accountType === 'dealer';
          },
        },
        passwordHash: secret,
        accountType: choice(['platform', 'dealer']),
        platformRole: {
          type: String,
          enum: platformRoles,
          required() {
            return this.accountType === 'platform';
          },
        },
        status,
        emailVerifiedAt: Date,
        passwordChangedAt: Date,
        lastLoginAt: Date,
        authVersion: { type: Number, default: 0 },
        bootstrap: Boolean,
        mfaNonce: { type: String, select: false },
        statusReason: { type: String, select: false },
      },
      [
        [{ normalizedEmail: 1 }, unique],
        [
          { normalizedMobile: 1 },
          { unique: true, partialFilterExpression: { normalizedMobile: { $type: 'string' } } },
        ],
        [{ bootstrap: 1 }, { unique: true, partialFilterExpression: { bootstrap: true } }],
      ],
    ),
    Business: define(
      'Business',
      'businesses',
      {
        ...company,
        contactEmail: required,
        contactMobile: required,
        ownerId: ref('User', false),
        staffLimit,
        status: choice(
          ['pending_activation', 'active', 'suspended', 'archived'],
          'pending_activation',
        ),
        approvedBy: ref('User'),
        approvedAt: { type: Date, required: true },
        suspendedBy: ref('User', false),
        suspendedAt: Date,
        suspensionReason: String,
        statusReason: { type: String, select: false },
        revision: { type: Number, default: 0 },
      },
      [
        [{ status: 1, _id: -1 }],
        [
          { contactEmail: 1 },
          { unique: true, partialFilterExpression: { status: 'pending_activation' } },
        ],
        [
          { contactMobile: 1 },
          { unique: true, partialFilterExpression: { status: 'pending_activation' } },
        ],
      ],
    ),
    Membership: define(
      'Membership',
      'memberships',
      {
        userId: ref('User'),
        businessId: ref('Business'),
        role: choice(businessRoles),
        statusReason: { type: String, select: false },
        permissions: { type: [String], default: undefined },
        status,
        invitedBy: ref('User'),
      },
      [
        [{ businessId: 1, userId: 1 }, unique],
        [
          { businessId: 1, role: 1 },
          { unique: true, partialFilterExpression: { role: 'owner' } },
        ],
        [{ userId: 1, status: 1 }],
        [{ businessId: 1, status: 1, _id: -1 }],
      ],
    ),
    AccessRequest: define(
      'AccessRequest',
      'accessRequests',
      {
        ...company,
        ...identity,
        status: choice(['pending', 'approved', 'rejected', 'withdrawn'], 'pending'),
        reviewedBy: ref('User', false),
        reviewedAt: Date,
        reviewReason: String,
        businessId: ref('Business', false),
      },
      [
        [{ normalizedEmail: 1 }, pending],
        [{ normalizedMobile: 1 }, pending],
        [{ status: 1, _id: -1 }],
      ],
    ),
    Invitation: define(
      'Invitation',
      'invitations',
      {
        ...identity,
        tokenDigest: secret,
        purpose: choice(['business', 'staff']),
        businessId: ref('Business'),
        role: choice(businessRoles),
        invitedBy: ref('User'),
        expiresAt,
        consumedAt: Date,
        revokedAt: Date,
      },
      [
        [{ tokenDigest: 1 }, unique],
        [{ businessId: 1, purpose: 1, revokedAt: 1, consumedAt: 1, expiresAt: 1 }],
        [{ businessId: 1, normalizedEmail: 1 }],
      ],
    ),
    OtpChallenge: define(
      'OtpChallenge',
      'otpChallenges',
      {
        binding: required,
        purpose: choice(['invitation', 'recovery']),
        recipientDigest: required,
        userId: ref('User', false),
        invitationId: ref('Invitation', false),
        codeDigest: secret,
        attempts: { type: Number, default: 0 },
        expiresAt,
        nextSendAt: expiresAt,
        sentAt: expiresAt,
        consumedAt: Date,
        grantDigest: { type: String, select: false },
        version: Number,
      },
      [
        [{ binding: 1 }, unique],
        [
          { grantDigest: 1 },
          { unique: true, partialFilterExpression: { grantDigest: { $type: 'string' } } },
        ],
        ttl,
      ],
    ),
    Session: define(
      'Session',
      'sessions',
      {
        userId: ref('User'),
        scope: choice(['dealer', 'platform']),
        businessId: ref('Business', false),
        membershipId: ref('Membership', false),
        family: required,
        refreshDigest: secret,
        expiresAt,
        lastUsedAt: expiresAt,
        revokedAt: Date,
        revocationReason: String,
        device: String,
        mfaVerifiedAt: Date,
        version: { type: Number, required: true },
      },
      [
        [{ family: 1 }, unique],
        [{ userId: 1, revokedAt: 1, expiresAt: 1 }],
        [{ businessId: 1, membershipId: 1, revokedAt: 1 }],
        ttl,
      ],
    ),
    MfaCredential: define(
      'MfaCredential',
      'mfaCredentials',
      {
        userId: ref('User'),
        encryptedSecret: secret,
        keyVersion: required,
        status: choice(['pending', 'enabled'], 'pending'),
        enabledAt: Date,
        lastStep: Number,
        challengeDigest: { type: String, select: false },
      },
      [[{ userId: 1 }, unique]],
    ),
    RecoveryCode: define(
      'RecoveryCode',
      'recoveryCodes',
      { userId: ref('User'), codeHash: secret, consumedAt: Date },
      [[{ userId: 1, codeHash: 1 }, unique]],
    ),
    AuditLog: define(
      'AuditLog',
      'auditLogs',
      {
        actorId: ref('User', false),
        scope: choice(['dealer', 'platform', 'public', 'system']),
        businessId: ref('Business', false),
        action: required,
        targetType: required,
        targetId: Schema.Types.ObjectId,
        requestId: required,
        metadata: new Schema({ reasonCode: String, limit: Number }, { _id: false }),
      },
      [
        [{ businessId: 1, createdAt: -1 }],
        [{ actorId: 1, createdAt: -1 }],
        [{ action: 1, createdAt: -1 }],
      ],
    ),
  };
}
export async function ensureIndexes(models) {
  for (const model of Object.values(models)) {
    await model.createCollection();
    await model.createIndexes();
  }
}
// Never provision collections on an overprivileged or unexpected deployment.
export async function verifyScope(db, env) {
  const name = db.databaseName;
  if (
    env.NODE_ENV === 'test' ||
    (env.NODE_ENV === 'development' && name !== 'sumitr_dev') ||
    ['admin', 'local', 'test', 'config'].includes(name)
  )
    return false;
  const { authInfo } = await db.admin().command({ connectionStatus: 1, showPrivileges: true });
  const roles = authInfo?.authenticatedUserRoles || [];
  const privileges = authInfo?.authenticatedUserPrivileges || [];
  const crud = ['find', 'insert', 'update', 'remove'];
  return (
    authInfo?.authenticatedUsers?.length === 1 &&
    roles.length === 1 &&
    roles[0].role === 'readWrite' &&
    roles[0].db === name &&
    privileges.some(
      (p) =>
        p.resource.db === name &&
        p.resource.collection === '' &&
        crud.every((a) => p.actions.includes(a)),
    ) &&
    !privileges.some(
      (p) => p.resource.db !== name && p.actions.some((a) => crud.includes(a) || a === 'anyAction'),
    )
  );
}
