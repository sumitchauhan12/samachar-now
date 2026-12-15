import Link from 'next/link';
export default function NotFound() {
  return <main className="wrap"><h1>खबर नहीं मिली</h1><p>यह खबर हटा दी गई है या पुरानी हो चुकी है। <Link href="/">ताज़ा खबरें देखें →</Link></p></main>;
}
