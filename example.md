# Sample: order processing

_DiagramForge export. The `diagram-json` block below stores the full state of the diagram:
position, size, rotation, descriptions, custom block types, extra fields and links.
Load it back to edit._

## Custom blocks

| Name | Shape | Fill | Border | W | H |
| --- | --- | --- | --- | --- | --- |
| Payment check | Subroutine | #fff4e5 | #f79009 | 210 | 118 |

## Fields

| Field | Block type | Kind | Multiple | Options | On the block |
| --- | --- | --- | --- | --- | --- |
| Owner | Payment check | Text | — | 0 | yes |
| Method | Payment check | List | yes | 3 | yes |
| Flags | Payment check | List with pictures | yes | 2 | yes |

## Blocks

| # | Type | Title | Description | X | Y | W | H | Angle |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | Start / end | Start |  | 114 | 34 | 156 | 60 | 0° |
| 2 | Input / output | Order details | The user picks items and a delivery address. | 106 | 135 | 172 | 72 | 0° |
| 3 | Decision | In stock? | Check stock for every SKU. | 112 | 260 | 160 | 96 | 0° |
| 4 | Display | Report shortage | Show which items are missing. | 106 | 425 | 172 | 76 | 0° |
| 5 | Block | Reserve items | Hold the items in stock for 15 minutes. | 490 | 272 | 168 | 72 | 0° |
| 6 | Block | Payment | Create the payment and wait for approval. | 490 | 34 | 168 | 72 | 0° |
| 7 | Subroutine | Pack the order | A warehouse worker packs the parcel. | 1020 | 32 | 176 | 76 | 0° |
| 8 | Start / end | End |  | 1030 | 433 | 156 | 60 | 0° |
| 9 | Text / comment | Comment | The shortage branch returns the user to the cart. | 280 | 40 | 200 | 60 | 0° |
| 10 | Payment check | Payment approved? | Waiting for the bank | 743 | 11 | 210 | 118 | 0° |

## Extra fields

| Block | Owner | Method | Flags |
| --- | --- | --- | --- |
| Payment approved? | Petrov | Card | Urgent |

## Links

| From | Direction | To | Label |
| --- | --- | --- | --- |
| Start | → | Order details |  |
| Order details | → | In stock? |  |
| In stock? | → | Reserve items | yes |
| In stock? | → | Report shortage | no |
| Payment approved? | → | Pack the order |  |
| Report shortage | → | End |  |
| Comment | — | In stock? |  |
| Reserve items | → | Payment |  |
| Payment | → | Payment approved? |  |
| Pack the order | → | End |  |

## Descriptions

### Order details

The user picks items and a delivery address.

### In stock?

Check stock for every SKU.

### Report shortage

Show which items are missing.

### Reserve items

Hold the items in stock for 15 minutes.

### Payment

Create the payment and wait for approval.

### Pack the order

A warehouse worker packs the parcel.

### Comment

The shortage branch returns the user to the cart.

### Payment approved?

Waiting for the bank

## Mermaid

```mermaid
flowchart TD
  nb_mxbsjp831ld202["Start"]
  nb_mxbsjp83zef78k["Order details"]
  nb_mxbsjp837dntyd["In stock?"]
  nb_mxbsjp83cvmhj6["Report shortage"]
  nb_mxbsjp83ang00w["Reserve items"]
  nb_mxbsjp8345zupj["Payment"]
  nb_mxbsjp83nd6tzc["Pack the order"]
  nb_mxbsjp83xsjw8k["End"]
  nb_mxbsjp837lranl["Comment"]
  nb_mxbsjp83rc1ohr["Payment approved?"]
  nb_mxbsjp831ld202 --> nb_mxbsjp83zef78k
  nb_mxbsjp83zef78k --> nb_mxbsjp837dntyd
  nb_mxbsjp837dntyd -->|yes| nb_mxbsjp83ang00w
  nb_mxbsjp837dntyd -->|no| nb_mxbsjp83cvmhj6
  nb_mxbsjp83rc1ohr --> nb_mxbsjp83nd6tzc
  nb_mxbsjp83cvmhj6 --> nb_mxbsjp83xsjw8k
  nb_mxbsjp837lranl --- nb_mxbsjp837dntyd
  nb_mxbsjp83ang00w --> nb_mxbsjp8345zupj
  nb_mxbsjp8345zupj --> nb_mxbsjp83rc1ohr
  nb_mxbsjp83nd6tzc --> nb_mxbsjp83xsjw8k
```

## Diagram data

```diagram-json
{
  "version": 3,
  "name": "Sample: order processing",
  "view": {
    "zoom": 1,
    "scrollX": 0,
    "scrollY": 0
  },
  "blockTypes": [
    {
      "id": "ct_mxbsjp83zqd5fw",
      "name": "Payment check",
      "shape": "subroutine",
      "fill": "#fff4e5",
      "stroke": "#f79009",
      "w": 210,
      "h": 118
    }
  ],
  "fieldDefs": [
    {
      "id": "f_mxbsjp83bk0xul",
      "type": "ct_mxbsjp83zqd5fw",
      "name": "Owner",
      "kind": "text",
      "multi": true,
      "options": [],
      "attrs": []
    },
    {
      "id": "f_mxbsjp837buojz",
      "type": "ct_mxbsjp83zqd5fw",
      "name": "Method",
      "kind": "list",
      "multi": true,
      "options": [
        {
          "id": "o_mxbsjp83298zvy",
          "name": "Card",
          "image": ""
        },
        {
          "id": "o_mxbsjp83hf7xmm",
          "name": "Instant transfer",
          "image": ""
        },
        {
          "id": "o_mxbsjp83u8f55a",
          "name": "Cash",
          "image": ""
        }
      ],
      "attrs": []
    },
    {
      "id": "f_mxbsjp83cmkr2p",
      "type": "ct_mxbsjp83zqd5fw",
      "name": "Flags",
      "kind": "list-image",
      "multi": true,
      "options": [
        {
          "id": "o_mxbsjp83c5mhvl",
          "name": "Urgent",
          "image": ""
        },
        {
          "id": "o_mxbsjp830y59ow",
          "name": "Repeat",
          "image": ""
        }
      ],
      "attrs": []
    }
  ],
  "fieldDisplay": {},
  "blocks": [
    {
      "id": "b_mxbsjp831ld202",
      "type": "terminator",
      "x": 114,
      "y": 34,
      "w": 156,
      "h": 60,
      "angle": 0,
      "title": "Start",
      "description": "",
      "fill": "#ffffff",
      "stroke": "",
      "fields": {}
    },
    {
      "id": "b_mxbsjp83zef78k",
      "type": "data",
      "x": 106,
      "y": 135,
      "w": 172,
      "h": 72,
      "angle": 0,
      "title": "Order details",
      "description": "The user picks items and a delivery address.",
      "fill": "#ffffff",
      "stroke": "",
      "fields": {}
    },
    {
      "id": "b_mxbsjp837dntyd",
      "type": "decision",
      "x": 112,
      "y": 260,
      "w": 160,
      "h": 96,
      "angle": 0,
      "title": "In stock?",
      "description": "Check stock for every SKU.",
      "fill": "#ffffff",
      "stroke": "",
      "fields": {}
    },
    {
      "id": "b_mxbsjp83cvmhj6",
      "type": "display",
      "x": 106,
      "y": 425,
      "w": 172,
      "h": 76,
      "angle": 0,
      "title": "Report shortage",
      "description": "Show which items are missing.",
      "fill": "#ffffff",
      "stroke": "",
      "fields": {}
    },
    {
      "id": "b_mxbsjp83ang00w",
      "type": "process",
      "x": 490,
      "y": 272,
      "w": 168,
      "h": 72,
      "angle": 0,
      "title": "Reserve items",
      "description": "Hold the items in stock for 15 minutes.",
      "fill": "#ffffff",
      "stroke": "",
      "fields": {}
    },
    {
      "id": "b_mxbsjp8345zupj",
      "type": "process",
      "x": 490,
      "y": 34,
      "w": 168,
      "h": 72,
      "angle": 0,
      "title": "Payment",
      "description": "Create the payment and wait for approval.",
      "fill": "#ffffff",
      "stroke": "",
      "fields": {}
    },
    {
      "id": "b_mxbsjp83nd6tzc",
      "type": "subroutine",
      "x": 1020,
      "y": 32,
      "w": 176,
      "h": 76,
      "angle": 0,
      "title": "Pack the order",
      "description": "A warehouse worker packs the parcel.",
      "fill": "#ffffff",
      "stroke": "",
      "fields": {}
    },
    {
      "id": "b_mxbsjp83xsjw8k",
      "type": "terminator",
      "x": 1030,
      "y": 433,
      "w": 156,
      "h": 60,
      "angle": 0,
      "title": "End",
      "description": "",
      "fill": "#ffffff",
      "stroke": "",
      "fields": {}
    },
    {
      "id": "b_mxbsjp837lranl",
      "type": "comment",
      "x": 280,
      "y": 40,
      "w": 200,
      "h": 60,
      "angle": 0,
      "title": "Comment",
      "description": "The shortage branch returns the user to the cart.",
      "fill": "transparent",
      "stroke": "",
      "fields": {}
    },
    {
      "id": "b_mxbsjp83rc1ohr",
      "type": "ct_mxbsjp83zqd5fw",
      "x": 743,
      "y": 11,
      "w": 210,
      "h": 118,
      "angle": 0,
      "title": "Payment approved?",
      "description": "Waiting for the bank",
      "fill": "#fff4e5",
      "stroke": "",
      "fields": {
        "f_mxbsjp83bk0xul": "Petrov",
        "f_mxbsjp837buojz": [
          "o_mxbsjp83298zvy"
        ],
        "f_mxbsjp83cmkr2p": [
          "o_mxbsjp83c5mhvl"
        ]
      }
    }
  ],
  "edges": [
    {
      "id": "e_mxbsjp84uiwrb3",
      "from": "b_mxbsjp831ld202",
      "to": "b_mxbsjp83zef78k",
      "fromSide": "s",
      "toSide": "n",
      "direction": "forward",
      "label": ""
    },
    {
      "id": "e_mxbsjp84hg5fdm",
      "from": "b_mxbsjp83zef78k",
      "to": "b_mxbsjp837dntyd",
      "fromSide": "s",
      "toSide": "n",
      "direction": "forward",
      "label": ""
    },
    {
      "id": "e_mxbsjp84mv0env",
      "from": "b_mxbsjp837dntyd",
      "to": "b_mxbsjp83ang00w",
      "fromSide": "e",
      "toSide": "w",
      "direction": "forward",
      "label": "yes"
    },
    {
      "id": "e_mxbsjp843zz1fb",
      "from": "b_mxbsjp837dntyd",
      "to": "b_mxbsjp83cvmhj6",
      "fromSide": "s",
      "toSide": "n",
      "direction": "forward",
      "label": "no"
    },
    {
      "id": "e_mxbsjp84htlk44",
      "from": "b_mxbsjp83rc1ohr",
      "to": "b_mxbsjp83nd6tzc",
      "fromSide": "e",
      "toSide": "w",
      "direction": "forward",
      "label": ""
    },
    {
      "id": "e_mxbsjp84c3duwu",
      "from": "b_mxbsjp83cvmhj6",
      "to": "b_mxbsjp83xsjw8k",
      "fromSide": "e",
      "toSide": "w",
      "direction": "forward",
      "label": ""
    },
    {
      "id": "e_mxbsjp847z7tcv",
      "from": "b_mxbsjp837lranl",
      "to": "b_mxbsjp837dntyd",
      "fromSide": "s",
      "toSide": "e",
      "direction": "none",
      "label": ""
    },
    {
      "id": "e_mxbslnnqeazdwu",
      "from": "b_mxbsjp83ang00w",
      "to": "b_mxbsjp8345zupj",
      "fromSide": "n",
      "toSide": "s",
      "direction": "forward",
      "label": ""
    },
    {
      "id": "e_mxbsnqc0efj85p",
      "from": "b_mxbsjp8345zupj",
      "to": "b_mxbsjp83rc1ohr",
      "fromSide": "e",
      "toSide": "w",
      "direction": "forward",
      "label": ""
    },
    {
      "id": "e_mxbso2sjg7j5pb",
      "from": "b_mxbsjp83nd6tzc",
      "to": "b_mxbsjp83xsjw8k",
      "fromSide": "s",
      "toSide": "n",
      "direction": "forward",
      "label": ""
    }
  ]
}
```
