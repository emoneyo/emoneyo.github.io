import { User } from '../types';

export interface SheetSyncResult {
  spreadsheetId: string;
  spreadsheetTitle: string;
  spreadsheetUrl: string;
  tabName: string;
  rowsCount: number;
  updatedAt: string;
}

export interface SheetRowView {
  rowNumber: number;
  memberId: string;
  username: string;
  name: string;
  email: string;
  phone: string;
  sponsorId: string;
  sponsorName: string;
  planName: string;
  planAmount: string;
  paymentAddress: string;
  verificationStatus: string;
  rejectionReason: string;
  registrationDate: string;
  device: string;
}

export const SHEET_HEADERS = [
  'Member ID',
  'Username',
  'Full Name',
  'Email',
  'Phone',
  'Sponsor ID',
  'Sponsor Name',
  'Plan Name',
  'Amount (INR)',
  'Payment UPI / Account',
  'Verification Status',
  'Rejection Reason',
  'Registration Date',
  'Primary Device',
];

export function formatMemberToSheetRow(u: User): string[] {
  const statusLabel =
    u.verificationStatus === 'approved'
      ? 'APPROVED'
      : u.verificationStatus === 'rejected'
      ? 'REJECTED'
      : 'PENDING';
  const latestDevice = u.activeDevices?.[0]
    ? `${u.activeDevices[0].deviceName || u.activeDevices[0].os || 'Device'} (${u.activeDevices[0].browser || 'Web'})`
    : 'Web Browser';

  return [
    u.memberId || '',
    u.username ? `@${u.username}` : '',
    u.name || '',
    u.email || '',
    u.phone || '',
    u.sponsorId || 'EMO10ADMIN01',
    u.sponsorName || '',
    u.planName || '',
    String(u.planAmount || 0),
    u.paymentAddress || '',
    statusLabel,
    u.rejectionReason || '',
    u.registrationDate || '',
    latestDevice,
  ];
}

async function sheetsApiFetch(url: string, accessToken: string, init?: RequestInit): Promise<any> {
  const res = await fetch(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
      ...(init?.headers || {}),
    },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const errMsg = data?.error?.message || `Google Sheets API Error (${res.status})`;
    const err: any = new Error(errMsg);
    err.status = res.status;
    throw err;
  }
  return data;
}

export async function getSpreadsheetMetadata(
  accessToken: string,
  spreadsheetId: string
): Promise<{ spreadsheetTitle: string; tabName: string; spreadsheetUrl: string }> {
  const data = await sheetsApiFetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}?fields=properties.title,spreadsheetUrl,sheets.properties.title`,
    accessToken
  );
  const tabName = data?.sheets?.[0]?.properties?.title || 'Registered Members';
  return {
    spreadsheetTitle: data?.properties?.title || 'EmoneyO Members Sheet',
    tabName,
    spreadsheetUrl: data?.spreadsheetUrl || `https://docs.google.com/spreadsheets/d/${spreadsheetId}/edit`,
  };
}

export async function createMembersSpreadsheet(
  accessToken: string,
  title = 'EmoneyO Registered Members Live Sheet'
): Promise<{ spreadsheetId: string; spreadsheetTitle: string; tabName: string; spreadsheetUrl: string }> {
  const data = await sheetsApiFetch('https://sheets.googleapis.com/v4/spreadsheets', accessToken, {
    method: 'POST',
    body: JSON.stringify({
      properties: { title },
      sheets: [
        {
          properties: {
            title: 'Members',
            gridProperties: { frozenRowCount: 1 },
          },
        },
      ],
    }),
  });
  return {
    spreadsheetId: data.spreadsheetId,
    spreadsheetTitle: data?.properties?.title || title,
    tabName: data?.sheets?.[0]?.properties?.title || 'Members',
    spreadsheetUrl: data.spreadsheetUrl || `https://docs.google.com/spreadsheets/d/${data.spreadsheetId}/edit`,
  };
}

export async function syncAllMembersToGoogleSheet(
  accessToken: string,
  users: User[],
  existingSheetId?: string
): Promise<SheetSyncResult> {
  let spreadsheetId = (existingSheetId || '').trim();
  let spreadsheetTitle = 'EmoneyO Registered Members Live Sheet';
  let tabName = 'Members';
  let spreadsheetUrl = '';

  if (!spreadsheetId) {
    const created = await createMembersSpreadsheet(accessToken, spreadsheetTitle);
    spreadsheetId = created.spreadsheetId;
    spreadsheetTitle = created.spreadsheetTitle;
    tabName = created.tabName;
    spreadsheetUrl = created.spreadsheetUrl;
  } else {
    try {
      const meta = await getSpreadsheetMetadata(accessToken, spreadsheetId);
      spreadsheetTitle = meta.spreadsheetTitle;
      tabName = meta.tabName;
      spreadsheetUrl = meta.spreadsheetUrl;
    } catch (err: any) {
      if (err?.status === 404) {
        const created = await createMembersSpreadsheet(accessToken, spreadsheetTitle);
        spreadsheetId = created.spreadsheetId;
        spreadsheetTitle = created.spreadsheetTitle;
        tabName = created.tabName;
        spreadsheetUrl = created.spreadsheetUrl;
      } else {
        throw err;
      }
    }
  }

  const values = [SHEET_HEADERS, ...users.map(formatMemberToSheetRow)];
  const range = `${tabName}!A1:N${Math.max(values.length + 50, 100)}`;

  // Clear stale rows beyond current count first, then write full current member table
  await sheetsApiFetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(range)}:clear`,
    accessToken,
    { method: 'POST', body: '{}' }
  );

  const writeRange = `${tabName}!A1:N${values.length}`;
  await sheetsApiFetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(writeRange)}?valueInputOption=USER_ENTERED`,
    accessToken,
    {
      method: 'PUT',
      body: JSON.stringify({
        range: writeRange,
        majorDimension: 'ROWS',
        values,
      }),
    }
  );

  return {
    spreadsheetId,
    spreadsheetTitle,
    spreadsheetUrl,
    tabName,
    rowsCount: users.length,
    updatedAt: new Date().toISOString(),
  };
}

export async function readGoogleSheetRows(
  accessToken: string,
  spreadsheetId: string
): Promise<{
  spreadsheetTitle: string;
  spreadsheetUrl: string;
  tabName: string;
  headers: string[];
  rows: SheetRowView[];
}> {
  const meta = await getSpreadsheetMetadata(accessToken, spreadsheetId);
  const range = `${meta.tabName}!A1:N1000`;
  const data = await sheetsApiFetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(range)}`,
    accessToken
  );

  const allRows: string[][] = Array.isArray(data?.values) ? data.values : [];
  const headers = allRows[0] || SHEET_HEADERS;
  const rows: SheetRowView[] = allRows.slice(1).map((r, idx) => ({
    rowNumber: idx + 2,
    memberId: r[0] || '',
    username: r[1] || '',
    name: r[2] || '',
    email: r[3] || '',
    phone: r[4] || '',
    sponsorId: r[5] || '',
    sponsorName: r[6] || '',
    planName: r[7] || '',
    planAmount: r[8] || '0',
    paymentAddress: r[9] || '',
    verificationStatus: (r[10] || 'PENDING').toLowerCase(),
    rejectionReason: r[11] || '',
    registrationDate: r[12] || '',
    device: r[13] || '',
  }));

  return {
    spreadsheetTitle: meta.spreadsheetTitle,
    spreadsheetUrl: meta.spreadsheetUrl,
    tabName: meta.tabName,
    headers,
    rows,
  };
}

export async function upsertSingleMemberInGoogleSheet(
  accessToken: string,
  spreadsheetId: string,
  user: User
): Promise<boolean> {
  if (!accessToken || !spreadsheetId || !user?.memberId) return false;
  try {
    const meta = await getSpreadsheetMetadata(accessToken, spreadsheetId);
    const idRange = `${meta.tabName}!A2:A1000`;
    const idRes = await sheetsApiFetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(idRange)}`,
      accessToken
    );
    const idRows: string[][] = Array.isArray(idRes?.values) ? idRes.values : [];
    const matchIdx = idRows.findIndex(
      (r) => String(r?.[0] || '').trim().toUpperCase() === user.memberId.trim().toUpperCase()
    );
    const rowValues = formatMemberToSheetRow(user);

    if (matchIdx !== -1) {
      const targetRow = matchIdx + 2;
      const updateRange = `${meta.tabName}!A${targetRow}:N${targetRow}`;
      await sheetsApiFetch(
        `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(updateRange)}?valueInputOption=USER_ENTERED`,
        accessToken,
        {
          method: 'PUT',
          body: JSON.stringify({
            range: updateRange,
            majorDimension: 'ROWS',
            values: [rowValues],
          }),
        }
      );
    } else {
      const appendRange = `${meta.tabName}!A:N`;
      await sheetsApiFetch(
        `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(appendRange)}:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`,
        accessToken,
        {
          method: 'POST',
          body: JSON.stringify({
            majorDimension: 'ROWS',
            values: [rowValues],
          }),
        }
      );
    }
    return true;
  } catch {
    return false;
  }
}
