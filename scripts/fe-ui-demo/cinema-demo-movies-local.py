"""Update only title and poster_url for existing local Cinema Star demo films.
Run with --preview first. No resets, inserts, deletes, or schedule changes.
Do not run on a shared or production database.
"""
import argparse
from sqlalchemy import text
from app.db import engine

FILMS = [('Phim Demo 01', 'The Grand Budapest Hotel', 'Hài', 'https://picsum.photos/seed/cinema1/300/450', '/artwork/films/film-01.webp'), ('Phim Demo 02', 'A Quiet Place', 'Kinh dị', 'https://picsum.photos/seed/cinema2/300/450', '/artwork/films/film-02.webp'), ('Phim Demo 03', 'Pride & Prejudice', 'Tình cảm', 'https://picsum.photos/seed/cinema3/300/450', '/artwork/films/film-03.webp'), ('Phim Demo 04', 'Ratatouille', 'Hoạt hình', 'https://picsum.photos/seed/cinema4/300/450', '/artwork/films/film-04.webp'), ('Phim Demo 05', 'Interstellar', 'Khoa học viễn tưởng', 'https://picsum.photos/seed/cinema5/300/450', '/artwork/films/film-05.webp'), ('Phim Demo 06', 'Pirates of the Caribbean: The Curse of the Black Pearl', 'Phiêu lưu', 'https://picsum.photos/seed/cinema6/300/450', '/artwork/films/film-06.webp'), ('Phim Demo 07', "The King's Speech", 'Tâm lý', 'https://picsum.photos/seed/cinema7/300/450', '/artwork/films/film-07.webp'), ('Phim Demo 08', 'The Man from U.N.C.L.E.', 'Hành động', 'https://picsum.photos/seed/cinema8/300/450', '/artwork/films/film-08.webp'), ('Phim Demo 09', 'The Intern', 'Hài', 'https://picsum.photos/seed/cinema9/300/450', '/artwork/films/film-09.webp'), ('Phim Demo 10', 'The Conjuring', 'Kinh dị', 'https://picsum.photos/seed/cinema10/300/450', '/artwork/films/film-10.webp'), ('Phim Demo 11', 'La La Land', 'Tình cảm', 'https://picsum.photos/seed/cinema11/300/450', '/artwork/films/film-11.webp'), ('Phim Demo 12', 'Coco', 'Hoạt hình', 'https://picsum.photos/seed/cinema12/300/450', '/artwork/films/film-12.webp'), ('Phim Demo 13', 'The Martian', 'Khoa học viễn tưởng', 'https://picsum.photos/seed/cinema13/300/450', '/artwork/films/film-13.webp'), ('Phim Demo 14', 'The Mummy', 'Phiêu lưu', 'https://picsum.photos/seed/cinema14/300/450', '/artwork/films/film-14.webp'), ('Phim Demo 15', 'The Shawshank Redemption', 'Tâm lý', 'https://picsum.photos/seed/cinema15/300/450', '/artwork/films/film-15.webp'), ('Phim Demo 16', 'Mission: Impossible – Fallout', 'Hành động', 'https://picsum.photos/seed/cinema16/300/450', '/artwork/films/film-16.webp'), ('Phim Demo 17', 'Paddington 2', 'Hài', 'https://picsum.photos/seed/cinema17/300/450', '/artwork/films/film-17.webp'), ('Phim Demo 18', 'Get Out', 'Kinh dị', 'https://picsum.photos/seed/cinema18/300/450', '/artwork/films/film-18.webp'), ('Phim Demo 19', 'Notting Hill', 'Tình cảm', 'https://picsum.photos/seed/cinema19/300/450', '/artwork/films/film-19.webp'), ('Phim Demo 20', 'Up', 'Hoạt hình', 'https://picsum.photos/seed/cinema20/300/450', '/artwork/films/film-20.webp'), ('Phim Demo 21', 'Arrival', 'Khoa học viễn tưởng', 'https://picsum.photos/seed/cinema21/300/450', '/artwork/films/film-21.webp'), ('Phim Demo 22', 'The Lord of the Rings: The Fellowship of the Ring', 'Phiêu lưu', 'https://picsum.photos/seed/cinema22/300/450', '/artwork/films/film-22.webp'), ('Phim Demo 23', 'Dead Poets Society', 'Tâm lý', 'https://picsum.photos/seed/cinema23/300/450', '/artwork/films/film-23.webp'), ('Phim Demo 24', 'Top Gun: Maverick', 'Hành động', 'https://picsum.photos/seed/cinema24/300/450', '/artwork/films/film-24.webp'), ('Phim Demo 25', 'Mrs. Doubtfire', 'Hài', 'https://picsum.photos/seed/cinema25/300/450', '/artwork/films/film-25.webp'), ('Phim Demo 26', 'The Others', 'Kinh dị', 'https://picsum.photos/seed/cinema26/300/450', '/artwork/films/film-26.webp'), ('Phim Demo 27', 'Before Sunrise', 'Tình cảm', 'https://picsum.photos/seed/cinema27/300/450', '/artwork/films/film-27.webp'), ('Phim Demo 28', 'Spirited Away', 'Hoạt hình', 'https://picsum.photos/seed/cinema28/300/450', '/artwork/films/film-28.webp'), ('Phim Demo 29', 'Inception', 'Khoa học viễn tưởng', 'https://picsum.photos/seed/cinema29/300/450', '/artwork/films/film-29.webp'), ('Phim Demo 30', 'Raiders of the Lost Ark', 'Phiêu lưu', 'https://picsum.photos/seed/cinema30/300/450', '/artwork/films/film-30.webp')]

def main():
    parser = argparse.ArgumentParser(description=__doc__)
    mode = parser.add_mutually_exclusive_group()
    mode.add_argument("--preview", action="store_true")
    mode.add_argument("--apply", action="store_true")
    mode.add_argument("--restore", action="store_true")
    args = parser.parse_args()
    write = args.apply or args.restore
    with engine.begin() as conn:
        plans = []
        problems = []
        for old, new, genre, old_poster, new_poster in FILMS:
            sql = "SELECT id, title, poster_url, genre, duration_minutes FROM movies WHERE title IN (:old, :new)"
            if write:
                sql += " FOR UPDATE"
            matches = conn.execute(text(sql), {"old": old, "new": new}).mappings().all()
            if len(matches) != 1:
                problems.append(f"{old}: found {len(matches)} matching rows; expected one")
                continue
            row = matches[0]
            before = (old, old_poster, genre)
            after = (new, new_poster, genre)
            actual = (row["title"], row["poster_url"], row["genre"])
            if actual not in (before, after):
                problems.append(f"{old}: title/poster/genre differs from expected demo data")
                continue
            target = before if args.restore else after
            plans.append((row, target))
        if problems:
            for item in problems:
                print("ERROR:", item)
            raise SystemExit("ABORTED: no changes made. Do not reset the database.")
        assert len(plans) == len(FILMS)
        count = 0
        for row, target in plans:
            title, poster, genre = target
            changed = (row["title"], row["poster_url"]) != (title, poster)
            print(f"#{row['id']} {row['title']} -> {title} | schedule duration unchanged: {row['duration_minutes']} min" + ("" if changed else " [unchanged]"))
            if not changed:
                continue
            count += 1
            if write:
                result = conn.execute(text("""
                    UPDATE movies SET title=:title, poster_url=:poster
                    WHERE id=:id AND title=:old_title AND poster_url=:old_poster AND genre=:genre
                """), {"title": title, "poster": poster, "id": row["id"],
                       "old_title": row["title"], "old_poster": row["poster_url"], "genre": genre})
                if result.rowcount != 1:
                    raise RuntimeError("Concurrent modification: all changes rolled back")
    print(f"{'COMMITTED' if write else 'PREVIEW ONLY'}: {count} of {len(FILMS)} films. No schedule or booking modifications.")

if __name__ == "__main__":
    main()
