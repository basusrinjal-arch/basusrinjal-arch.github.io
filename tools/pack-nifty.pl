# Saves the 50 NIFTY companies from Finterm's nightly file as data/nifty.json, the figures shown until tonight's file has loaded.
use strict; use JSON::PP; my($in,$out)=@ARGV; local $/; open my $f,'<:raw',$in or die; my $d=decode_json(<$f>); close $f; my $s=$d->{stocks}; my @r;
for my $n(@{$d->{nifty50}}){my $x=$s->{$n->[0]} or die "no figures for $n->[0]"; push @r,[$n->[0],$n->[1],$n->[2],@$x[0..3],@$x[7,8]]}
my $j=JSON::PP->new->canonical->utf8; open my $o,'>:raw',$out or die; print $o '{"date":"'.$d->{date}.'","index":'.$j->encode([@{$d->{index}{'^NSEI'}}[2,3]]).",\"rows\":[\n".join(",\n",map{$j->encode($_)}@r)."\n]}\n"; close $o; print scalar(@r)." companies, $d->{date}\n";
