# Пример: оформление заказа

_Экспорт DiagramForge. Блок ниже `diagram-json` хранит полное состояние схемы:
position, size, rotation, descriptions, custom block types, extra fields and links.
Load it back to edit._

## Свои блоки

| Название | Форма | Заливка | Окантовка | Ш | В |
| --- | --- | --- | --- | --- | --- |
| Проверка оплаты | Подпрограмма | #fff4e5 | #f79009 | 210 | 118 |

## Поля

| Поле | Тип блока | Вид | Несколько | Вариантов | На блоке |
| --- | --- | --- | --- | --- | --- |
| Ответственный | Проверка оплаты | Текст | — | 0 | да |
| Способ | Проверка оплаты | Список | да | 3 | да |
| Метки | Проверка оплаты | Список с картинками | да | 2 | да |

## Блоки

| # | Тип | Заголовок | Описание | X | Y | Ш | В | Угол |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | Начало / конец | Начало |  | 114 | 34 | 156 | 60 | 0° |
| 2 | Ввод / вывод | Данные заказа | Пользователь выбирает товары и адрес доставки. | 106 | 135 | 172 | 72 | 0° |
| 3 | Условие | Склад в наличии? | Проверяем остатки по каждому артикулу. | 112 | 260 | 160 | 96 | 0° |
| 4 | Дисплей | Сообщить об отказе | Показываем, каких позиций не хватает. | 106 | 425 | 172 | 76 | 0° |
| 5 | Блок | Резерв товара | Блокируем позиции на складе на 15 минут. | 490 | 272 | 168 | 72 | 0° |
| 6 | Блок | Оплата | Создаём платёж и ждём подтверждения. | 490 | 34 | 168 | 72 | 0° |
| 7 | Подпрограмма | Сборка заказа | Кладовщик комплектует посылку. | 1020 | 32 | 176 | 76 | 0° |
| 8 | Начало / конец | Конец |  | 1030 | 433 | 156 | 60 | 0° |
| 9 | Текст / комментарий | Комментарий | Ветка отказа возвращает пользователя в корзину. | 280 | 40 | 200 | 60 | 0° |
| 10 | Проверка оплаты | Оплата подтверждена? | Ждём ответа банка | 743 | 11 | 210 | 118 | 0° |

## Дополнительные поля

| Блок | Ответственный | Способ | Метки |
| --- | --- | --- | --- |
| Оплата подтверждена? | Петров | Карта | Срочно |

## Связи

| Откуда | Направление | Куда | Подпись |
| --- | --- | --- | --- |
| Начало | → | Данные заказа |  |
| Данные заказа | → | Склад в наличии? |  |
| Склад в наличии? | → | Резерв товара | да |
| Склад в наличии? | → | Сообщить об отказе | нет |
| Оплата подтверждена? | → | Сборка заказа |  |
| Сообщить об отказе | → | Конец |  |
| Комментарий | — | Склад в наличии? |  |
| Резерв товара | → | Оплата |  |
| Оплата | → | Оплата подтверждена? |  |
| Сборка заказа | → | Конец |  |

## Описания

### Данные заказа

Пользователь выбирает товары и адрес доставки.

### Склад в наличии?

Проверяем остатки по каждому артикулу.

### Сообщить об отказе

Показываем, каких позиций не хватает.

### Резерв товара

Блокируем позиции на складе на 15 минут.

### Оплата

Создаём платёж и ждём подтверждения.

### Сборка заказа

Кладовщик комплектует посылку.

### Комментарий

Ветка отказа возвращает пользователя в корзину.

### Оплата подтверждена?

Ждём ответа банка

## Mermaid

```mermaid
flowchart TD
  nb_mxbsjp831ld202["Начало"]
  nb_mxbsjp83zef78k["Данные заказа"]
  nb_mxbsjp837dntyd["Склад в наличии?"]
  nb_mxbsjp83cvmhj6["Сообщить об отказе"]
  nb_mxbsjp83ang00w["Резерв товара"]
  nb_mxbsjp8345zupj["Оплата"]
  nb_mxbsjp83nd6tzc["Сборка заказа"]
  nb_mxbsjp83xsjw8k["Конец"]
  nb_mxbsjp837lranl["Комментарий"]
  nb_mxbsjp83rc1ohr["Оплата подтверждена?"]
  nb_mxbsjp831ld202 --> nb_mxbsjp83zef78k
  nb_mxbsjp83zef78k --> nb_mxbsjp837dntyd
  nb_mxbsjp837dntyd -->|да| nb_mxbsjp83ang00w
  nb_mxbsjp837dntyd -->|нет| nb_mxbsjp83cvmhj6
  nb_mxbsjp83rc1ohr --> nb_mxbsjp83nd6tzc
  nb_mxbsjp83cvmhj6 --> nb_mxbsjp83xsjw8k
  nb_mxbsjp837lranl --- nb_mxbsjp837dntyd
  nb_mxbsjp83ang00w --> nb_mxbsjp8345zupj
  nb_mxbsjp8345zupj --> nb_mxbsjp83rc1ohr
  nb_mxbsjp83nd6tzc --> nb_mxbsjp83xsjw8k
```

## Данные схемы

```diagram-json
{
  "version": 3,
  "name": "Пример: оформление заказа",
  "view": {
    "zoom": 1,
    "scrollX": 0,
    "scrollY": 0
  },
  "blockTypes": [
    {
      "id": "ct_mxbsjp83zqd5fw",
      "name": "Проверка оплаты",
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
      "name": "Ответственный",
      "kind": "text",
      "multi": true,
      "options": [],
      "attrs": []
    },
    {
      "id": "f_mxbsjp837buojz",
      "type": "ct_mxbsjp83zqd5fw",
      "name": "Способ",
      "kind": "list",
      "multi": true,
      "options": [
        {
          "id": "o_mxbsjp83298zvy",
          "name": "Карта",
          "image": ""
        },
        {
          "id": "o_mxbsjp83hf7xmm",
          "name": "СБП",
          "image": ""
        },
        {
          "id": "o_mxbsjp83u8f55a",
          "name": "Наличные",
          "image": ""
        }
      ],
      "attrs": []
    },
    {
      "id": "f_mxbsjp83cmkr2p",
      "type": "ct_mxbsjp83zqd5fw",
      "name": "Метки",
      "kind": "list-image",
      "multi": true,
      "options": [
        {
          "id": "o_mxbsjp83c5mhvl",
          "name": "Срочно",
          "image": ""
        },
        {
          "id": "o_mxbsjp830y59ow",
          "name": "Повтор",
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
      "title": "Начало",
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
      "title": "Данные заказа",
      "description": "Пользователь выбирает товары и адрес доставки.",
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
      "title": "Склад в наличии?",
      "description": "Проверяем остатки по каждому артикулу.",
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
      "title": "Сообщить об отказе",
      "description": "Показываем, каких позиций не хватает.",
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
      "title": "Резерв товара",
      "description": "Блокируем позиции на складе на 15 минут.",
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
      "title": "Оплата",
      "description": "Создаём платёж и ждём подтверждения.",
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
      "title": "Сборка заказа",
      "description": "Кладовщик комплектует посылку.",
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
      "title": "Конец",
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
      "title": "Комментарий",
      "description": "Ветка отказа возвращает пользователя в корзину.",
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
      "title": "Оплата подтверждена?",
      "description": "Ждём ответа банка",
      "fill": "#fff4e5",
      "stroke": "",
      "fields": {
        "f_mxbsjp83bk0xul": "Петров",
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
      "label": "да"
    },
    {
      "id": "e_mxbsjp843zz1fb",
      "from": "b_mxbsjp837dntyd",
      "to": "b_mxbsjp83cvmhj6",
      "fromSide": "s",
      "toSide": "n",
      "direction": "forward",
      "label": "нет"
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
